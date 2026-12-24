"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import type { Role } from "@/lib/profile";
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

/** Carrier: new rides in the area also by mail, or only in the bell */
export async function setRideMails(on: boolean): Promise<{ error?: string }> {
  try {
    await apiFetch("/me/carrier-profile", { method: "PATCH", body: JSON.stringify({ ride_mails: on }) });
  } catch {
    const t = await getT();
    return { error: t("Nije sačuvano. Pokušaj ponovo.") };
  }
  revalidatePath("/dashboard/profil");
  return {};
}

export async function switchRole(role: Role) {
  await apiFetch("/me/role", { method: "PUT", body: JSON.stringify({ role }) });
  if (role === "carrier") {
    const carrier = await apiFetch<{ setup_step: number }>("/me/carrier-profile");
    if (carrier.setup_step < 4) redirect("/pocetak/prevoznik");
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard");
}
