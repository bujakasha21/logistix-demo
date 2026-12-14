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

/** Carrier: send a new offer, change a pending one, or send again after withdrawing */
export async function sendOffer(requestId: number, data: { price_km: number; vehicle_id: number | null; message: string }) {
  return run(`/requests/${requestId}/offers`, { body: JSON.stringify(data) });
}

export async function withdrawOffer(offerId: number) {
  return run(`/offers/${offerId}/withdraw`);
}

/** Customer: accepting one offer rejects the others and shows both sides each other's contact */
export async function acceptOffer(offerId: number) {
  return run(`/offers/${offerId}/accept`);
}

export async function rejectOffer(offerId: number) {
  return run(`/offers/${offerId}/reject`);
}

/** Customer: cancel a request before agreeing on a carrier; waiting offers are rejected */
export async function cancelRequest(requestId: number) {
  return run(`/requests/${requestId}/cancel`);
}
