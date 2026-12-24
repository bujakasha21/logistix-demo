import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { auth } from "./auth";
import { LANG_COOKIE, toLang } from "./i18n/core";
import { getT } from "./i18n/server";

const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

/** Cached per request, like everything the layout and the page both ask for */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** One token per request: minting it reads the session and the signing key from the database */
const getToken = cache(async () => (await auth.api.getToken({ headers: await headers() })).token);

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Calls the FastAPI backend as the signed-in user (server side only).
 * Better Auth mints a short-lived JWT, so the token never reaches browser JavaScript.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  // Errors come back in this language and the API keeps it for mails; without a choice it changes nothing
  const lang = (await cookies()).get(LANG_COOKIE)?.value;
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(lang && { "Accept-Language": toLang(lang) }),
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const t = await getT();
    throw new ApiError(res.status, typeof body.detail === "string" ? body.detail : t("Greška na serveru."));
  }
  // 204 No Content (e.g. DELETE) has no body to parse
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
