"use server";

import { revalidatePath } from "next/cache";
import { ApiError, apiFetch } from "@/lib/session";

type Result = { error?: string };

async function run(path: string, body?: unknown, invalid = "Upiši razlog (bar 2 znaka)."): Promise<Result> {
  try {
    await apiFetch(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: invalid };
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: "Nije uspjelo. Pokušaj ponovo." };
  }
  // The layout too: the menu shows the number of open reports
  revalidatePath("/dashboard", "layout");
  return {};
}

const id = (userId: string) => encodeURIComponent(userId);

export const blockUser = async (userId: string, reason: string) => run(`/admin/users/${id(userId)}/block`, { reason });
export const unblockUser = async (userId: string) => run(`/admin/users/${id(userId)}/unblock`);
export const verifyCarrier = async (userId: string, verified: boolean) => run(`/admin/carriers/${id(userId)}/verify`, { verified });
export const closeReport = async (reportId: number, status: "resolved" | "dismissed") => run(`/admin/reports/${reportId}/close`, { status });
export const writeAboutReport = async (reportId: number, to: "reporter" | "subject", body: string, photos: string[]) => run(`/admin/reports/${reportId}/messages`, { to, body, photos }, "Poruka nije poslana. Pokušaj ponovo.");
