"use server";

import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { findPlace } from "@/lib/places";
import { ApiError, apiFetch } from "@/lib/session";

export type FormState = { error?: string };

/** "1.200" or "1200 kg" → 1200; empty or not a number → null */
function whole(value: FormDataEntryValue | null) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

/** Floor select: "" = not said; lift only matters above the ground floor */
function floor(formData: FormData, end: "pickup" | "dropoff") {
  const raw = String(formData.get(`${end}_floor`) ?? "");
  const value = raw === "" ? null : Number(raw);
  const elevator = formData.get(`${end}_elevator`);
  return {
    [`${end}_floor`]: value,
    [`${end}_elevator`]: value && elevator ? elevator === "yes" : null,
  };
}

/** The form's fields as the API expects them; towns from the list carry coordinates, so carriers within range can find the request */
function requestBody(formData: FormData) {
  const body = {
    category: formData.get("category"),
    cargo: String(formData.get("cargo") ?? "").trim(),
    pickup_city: String(formData.get("pickup_city") ?? "").trim(),
    dropoff_city: String(formData.get("dropoff_city") ?? "").trim(),
    transport_date: String(formData.get("transport_date") ?? ""),
    transport_date_to: String(formData.get("transport_date_to") ?? "") || null,
    size: formData.get("size") || null,
    weight_kg: whole(formData.get("weight_kg")),
    budget_km: whole(formData.get("budget_km")),
    ...floor(formData, "pickup"),
    ...floor(formData, "dropoff"),
    needs_help: formData.get("needs_help") === "on",
    urgent: formData.get("urgent") === "on",
    auction_hours: formData.get("auction") === "on" ? Number(formData.get("auction_hours")) || 48 : null,
    photos: formData.getAll("photos").map(String),
    // From a carrier's profile: the request goes only to them (ignored by the API on edit)
    target_carrier_id: String(formData.get("target_carrier_id") ?? "") || null,
  };
  const pickup = findPlace(body.pickup_city);
  const dropoff = findPlace(body.dropoff_city);
  return {
    ...body,
    pickup_lat: pickup?.lat ?? null,
    pickup_lng: pickup?.lng ?? null,
    dropoff_lat: dropoff?.lat ?? null,
    dropoff_lng: dropoff?.lng ?? null,
  };
}

async function save(path: string, method: "POST" | "PATCH", formData: FormData): Promise<FormState> {
  const t = await getT();
  const body = requestBody(formData);
  if (!body.transport_date) return { error: t("Izaberi kad treba prevoz.") };
  try {
    await apiFetch(path, { method, body: JSON.stringify(body) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: t("Provjeri polja i pokušaj ponovo.") };
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
  return {};
}

export async function createRequest(_: FormState, formData: FormData): Promise<FormState> {
  const result = await save("/requests", "POST", formData);
  if (result.error) return result;
  redirect("/dashboard/zahtjevi");
}

/** Only while no carrier has sent an offer; the API says so otherwise */
export async function updateRequest(id: number, _: FormState, formData: FormData): Promise<FormState> {
  const result = await save(`/requests/${id}`, "PATCH", formData);
  if (result.error) return result;
  redirect(`/dashboard/zahtjevi/${id}`);
}
