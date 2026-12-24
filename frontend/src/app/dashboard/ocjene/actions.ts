"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n/server";
import { ApiError, apiFetch } from "@/lib/session";

export async function submitReview(offerId: number, data: { happened: boolean; rating: number | null; comment: string | null }) {
  const t = await getT();
  try {
    await apiFetch(`/offers/${offerId}/review`, { method: "POST", body: JSON.stringify(data) });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: t("Nije uspjelo. Pokušaj ponovo.") };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}
