"use server";

import { revalidatePath } from "next/cache";
import { ApiError, apiFetch } from "@/lib/session";

export async function submitReview(offerId: number, data: { happened: boolean; rating: number | null; comment: string | null }) {
  try {
    await apiFetch(`/offers/${offerId}/review`, { method: "POST", body: JSON.stringify(data) });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: "Nije uspjelo. Pokušaj ponovo." };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}
