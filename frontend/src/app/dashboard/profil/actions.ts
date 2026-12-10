"use server";

import { revalidatePath } from "next/cache";
import { ApiError, apiFetch } from "@/lib/session";

export type ProfileState = { ok?: boolean; error?: string };

export async function updateProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const clean = (key: string) => String(formData.get(key) ?? "").trim() || null;
  try {
    await apiFetch("/me/profile", {
      method: "PATCH",
      body: JSON.stringify({ phone: clean("phone"), city: clean("city") }),
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
  revalidatePath("/dashboard/profil");
  return { ok: true };
}
