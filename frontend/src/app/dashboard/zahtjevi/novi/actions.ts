"use server";

import { redirect } from "next/navigation";
import { findPlace } from "@/lib/places";
import { ApiError, apiFetch } from "@/lib/session";

export type FormState = { error?: string };

export async function createRequest(_: FormState, formData: FormData): Promise<FormState> {
  const body = {
    category: formData.get("category"),
    cargo: String(formData.get("cargo") ?? "").trim(),
    pickup_city: String(formData.get("pickup_city") ?? "").trim(),
    dropoff_city: String(formData.get("dropoff_city") ?? "").trim(),
    transport_date: String(formData.get("transport_date") ?? ""),
    transport_date_to: String(formData.get("transport_date_to") ?? "") || null,
  };
  // Towns from the list carry coordinates, so carriers within range can find the request
  const pickup = findPlace(body.pickup_city);
  const dropoff = findPlace(body.dropoff_city);
  const coords = {
    pickup_lat: pickup?.lat ?? null,
    pickup_lng: pickup?.lng ?? null,
    dropoff_lat: dropoff?.lat ?? null,
    dropoff_lng: dropoff?.lng ?? null,
  };
  if (!body.transport_date) return { error: "Izaberi kad treba prevoz." };
  try {
    await apiFetch("/requests", { method: "POST", body: JSON.stringify({ ...body, ...coords }) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: "Provjeri polja i pokušaj ponovo." };
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
  redirect("/dashboard/zahtjevi");
}
