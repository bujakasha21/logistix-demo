"use server";

import type { ReportReason } from "@/lib/admin";
import { ApiError, apiFetch } from "@/lib/session";

export type ReportTarget = "carrier" | "request" | "offer";

/** Tell the admin about another user; the API works out who it is about */
export async function sendReport(target: ReportTarget, id: string, reason: ReportReason, details: string): Promise<{ error?: string }> {
  try {
    await apiFetch("/reports", { method: "POST", body: JSON.stringify({ target, id, reason, details: details.trim() }) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: "Izaberi razlog i opiši šta se desilo (bar 5 znakova)." };
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: "Nije uspjelo. Pokušaj ponovo." };
  }
  return {};
}
