"use server";

import { revalidatePath } from "next/cache";
import { ApiError, apiFetch } from "@/lib/session";

type Result = { error?: string };

async function run(path: string, init?: RequestInit): Promise<Result> {
  try {
    await apiFetch(path, { method: "POST", ...init });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: "Nije uspjelo. Pokušaj ponovo." };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}

/** Carrier: one offer per request */
export async function sendOffer(requestId: number, data: { price_km: number; vehicle_id: number | null; message: string }) {
  return run(`/requests/${requestId}/offers`, { body: JSON.stringify(data) });
}

/** Carrier, in an auction: go under their own price while it lasts */
export async function lowerOffer(offerId: number, price_km: number) {
  return run(`/offers/${offerId}/lower`, { body: JSON.stringify({ price_km }) });
}

export async function withdrawOffer(offerId: number) {
  return run(`/offers/${offerId}/withdraw`);
}

export async function rejectOffer(offerId: number) {
  return run(`/offers/${offerId}/reject`);
}

/** Customer: cancel a request before agreeing on a carrier; waiting offers are rejected */
export async function cancelRequest(requestId: number) {
  return run(`/requests/${requestId}/cancel`);
}
