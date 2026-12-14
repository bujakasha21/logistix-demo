"use server";

import { redirect } from "next/navigation";
import { findPlace } from "@/lib/places";
import { ApiError, apiFetch } from "@/lib/session";

export type FormState = { error?: string };

/** The form's fields as the API expects them; towns from the list carry coordinates, so carriers within range can find the request */
function requestBody(formData: FormData) {
  const body = {
    category: formData.get("category"),
    cargo: String(formData.get("cargo") ?? "").trim(),
    pickup_city: String(formData.get("pickup_city") ?? "").trim(),
    dropoff_city: String(formData.get("dropoff_city") ?? "").trim(),
    transport_date: String(formData.get("transport_date") ?? ""),
    transport_date_to: String(formData.get("transport_date_to") ?? "") || null,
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
  const body = requestBody(formData);
  if (!body.transport_date) return { error: "Izaberi kad treba prevoz." };
  try {
    await apiFetch(path, { method, body: JSON.stringify(body) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: "Provjeri polja i pokušaj ponovo." };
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
