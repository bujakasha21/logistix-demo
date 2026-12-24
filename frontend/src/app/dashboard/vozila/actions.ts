"use server";

import { revalidatePath } from "next/cache";
import type { Vehicle, VehicleInput } from "@/lib/carrier";
import { getT } from "@/lib/i18n/server";
import { ApiError, apiFetch } from "@/lib/session";

/** Creates a vehicle, or replaces it when an id is given. */
export async function saveVehicle(data: VehicleInput, id?: number): Promise<{ vehicle?: Vehicle; error?: string }> {
  const t = await getT();
  try {
    const vehicle = await apiFetch<Vehicle>(id ? `/me/vehicles/${id}` : "/me/vehicles", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(data),
    });
    revalidatePath("/dashboard", "layout");
    return { vehicle };
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: t("Provjeri brojeve: nosivost do 60.000 kg, mjere veće od nule.") };
    return { error: t("Vozilo nije sačuvano. Pokušaj ponovo.") };
  }
}

export async function deleteVehicle(id: number) {
  await apiFetch(`/me/vehicles/${id}`, { method: "DELETE" });
  revalidatePath("/dashboard", "layout");
}
