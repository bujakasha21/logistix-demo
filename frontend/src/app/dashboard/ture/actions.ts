"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n/server";
import { findPlace } from "@/lib/places";
import { ApiError, apiFetch } from "@/lib/session";

export type TripState = { error?: string };

/** Announce an empty drive; both towns must be from the list, because requests are matched by coordinates */
export async function addTrip(_: TripState, formData: FormData): Promise<TripState> {
  const t = await getT();
  const from = findPlace(String(formData.get("from_city") ?? "").trim());
  const to = findPlace(String(formData.get("to_city") ?? "").trim());
  // Named by DateRangeInput
  const day = String(formData.get("transport_date") ?? "");
  if (!from || !to) return { error: t("Izaberi oba mjesta sa ponuđene liste.") };
  if (from.name === to.name) return { error: t("Polazak i dolazak ne mogu biti isto mjesto.") };
  if (!day) return { error: t("Izaberi kada voziš.") };
  try {
    await apiFetch("/me/trips", {
      method: "POST",
      body: JSON.stringify({
        from_city: from.name,
        from_lat: from.lat,
        from_lng: from.lng,
        to_city: to.name,
        to_lat: to.lat,
        to_lng: to.lng,
        date_from: day,
        date_to: String(formData.get("transport_date_to") ?? "") || null,
      }),
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.status === 422 ? t("Provjeri polja i pokušaj ponovo.") : error.message };
    throw error;
  }
  revalidatePath("/dashboard/ture");
  return {};
}

export async function deleteTrip(id: number): Promise<TripState> {
  const t = await getT();
  try {
    await apiFetch(`/me/trips/${id}`, { method: "DELETE" });
  } catch (error) {
    // Already gone, e.g. removed in another tab
    if (!(error instanceof ApiError && error.status === 404)) return { error: t("Nije obrisano. Pokušaj ponovo.") };
  }
  revalidatePath("/dashboard/ture");
  return {};
}
