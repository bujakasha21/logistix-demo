import "server-only";
import { headers } from "next/headers";
import { auth } from "./auth";

const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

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
  const { token } = await auth.api.getToken({ headers: await headers() });
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, typeof body.detail === "string" ? body.detail : "Greška na serveru.");
  }
  // 204 No Content (e.g. DELETE) has no body to parse
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
