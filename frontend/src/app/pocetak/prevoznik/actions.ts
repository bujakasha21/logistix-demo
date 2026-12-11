"use server";

import { redirect } from "next/navigation";
import { CITIES } from "@/lib/cities";
import { ApiError, apiFetch } from "@/lib/session";

export type CarrierForm = {
  type: "individual" | "company";
  displayName: string;
  companyId: string;
  phone: string;
  vehicleType: string;
  payloadKg: number;
  hasLift: boolean;
  city: string;
  radiusKm: number;
  services: string[];
};

export async function finishCarrierOnboarding(form: CarrierForm, hasVehicle: boolean): Promise<{ error: string }> {
  const city = CITIES.find((c) => c.name === form.city);
  if (!city || !form.displayName.trim() || !form.phone.trim() || form.payloadKg <= 0) {
    return { error: "Popuni sva polja." };
  }

  try {
    await apiFetch("/me/profile", { method: "PATCH", body: JSON.stringify({ phone: form.phone.trim(), city: city.name }) });
    await apiFetch("/me/carrier-profile", {
      method: "PATCH",
      body: JSON.stringify({
        type: form.type,
        display_name: form.displayName.trim(),
        company_id_number: form.type === "company" ? form.companyId.trim() || null : null,
        base_city: city.name,
        base_lat: city.lat,
        base_lng: city.lng,
        radius_km: form.radiusKm,
        services: form.services,
        setup_step: 4,
      }),
    });
    if (!hasVehicle) {
      await apiFetch("/me/vehicles", {
        method: "POST",
        body: JSON.stringify({ type: form.vehicleType, payload_kg: form.payloadKg, has_lift: form.hasLift }),
      });
    }
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405) && process.env.NODE_ENV === "development") {
      return { error: "Backend još nema rute /me/carrier-profile i /me/vehicles (docs/zadatak-backend.md)." };
    }
    if (error instanceof ApiError && error.status === 422) return { error: "Provjeri unesene podatke." };
    return { error: "Snimanje nije uspjelo. Pokušaj ponovo." };
  }

  redirect("/dashboard");
}
