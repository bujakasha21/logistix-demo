"use server";

import { redirect } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/session";
import type { Role } from "@/lib/profile";

export async function chooseRole(role: Role) {
  try {
    await apiFetch("/me/role", { method: "POST", body: JSON.stringify({ role }) });
  } catch (error) {
    // 409 = role was already picked (e.g. double click); just continue
    if (!(error instanceof ApiError && error.status === 409)) throw error;
  }
  redirect(role === "carrier" ? "/dashboard/postavke" : "/dashboard");
}
