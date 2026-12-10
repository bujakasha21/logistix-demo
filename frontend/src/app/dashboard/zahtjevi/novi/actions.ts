"use server";

import { redirect } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/session";

export type FormState = { error?: string };

export async function createRequest(_: FormState, formData: FormData): Promise<FormState> {
  const body = {
    category: formData.get("category"),
    cargo: String(formData.get("cargo") ?? "").trim(),
    pickup_city: String(formData.get("pickup_city") ?? "").trim(),
    dropoff_city: String(formData.get("dropoff_city") ?? "").trim(),
    transport_date: formData.get("transport_date"),
  };
  try {
    await apiFetch("/requests", { method: "POST", body: JSON.stringify(body) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: "Provjeri polja i pokušaj ponovo." };
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
  redirect("/dashboard/zahtjevi");
}
