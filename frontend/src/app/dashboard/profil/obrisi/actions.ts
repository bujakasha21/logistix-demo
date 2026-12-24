"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { ApiError } from "@/lib/session";

/** Returns what went wrong; on success the user ends up signed out on the public page */
export async function deleteAccount(token: string): Promise<string | null> {
  const t = await getT();
  try {
    await auth.api.deleteUser({ body: { token }, headers: await headers() });
  } catch (error) {
    // Our API refused, e.g. a transport is agreed (beforeDelete in lib/auth.ts)
    if (error instanceof ApiError) return error.message;
    if (error instanceof APIError) return t("Link je istekao ili je već iskorišten. Zatraži novi na profilu.");
    throw error;
  }
  redirect("/brisanje-podataka?obrisano=1");
}
