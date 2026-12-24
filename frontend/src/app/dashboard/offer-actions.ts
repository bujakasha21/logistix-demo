"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n/server";
import { ApiError, apiFetch } from "@/lib/session";

type Result = { error?: string };

async function run(path: string, init?: RequestInit): Promise<Result> {
  const t = await getT();
  try {
    await apiFetch(path, { method: "POST", ...init });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: t("Nije uspjelo. Pokušaj ponovo.") };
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

/** Carrier, on an agreed job: mark the next step */
export async function markStage(offerId: number, stage: string) {
  return run(`/offers/${offerId}/stage`, { body: JSON.stringify({ stage }) });
}

/** Carrier: the vehicle stands still, the customer hears about it; the location goes only when they chose to send it */
export async function reportProblem(offerId: number, kind: string, note: string, location: { lat: number; lng: number } | null) {
  return run(`/offers/${offerId}/problem`, {
    body: JSON.stringify({ kind, note: note.trim() || null, location: location && { lat: location.lat.toFixed(6), lng: location.lng.toFixed(6) } }),
  });
}

export async function endProblem(offerId: number) {
  return run(`/offers/${offerId}/problem`, { method: "DELETE" });
}

/** Carrier's phone while driving; nothing on the page changes, so no revalidation */
export async function sendLocation(offerId: number, lat: number, lng: number) {
  const t = await getT();
  try {
    await apiFetch(`/offers/${offerId}/location`, { method: "POST", body: JSON.stringify({ lat: lat.toFixed(6), lng: lng.toFixed(6) }) });
    return {};
  } catch (error) {
    return { error: error instanceof ApiError ? error.message : t("Lokacija nije poslata.") };
  }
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
