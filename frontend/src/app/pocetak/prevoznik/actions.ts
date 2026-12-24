"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { ApiError, apiFetch } from "@/lib/session";

export type CarrierForm = {
  type: "individual" | "company";
  displayName: string;
  companyId: string;
  phone: string;
  city: string;
  lat: number;
  lng: number;
  radiusKm: number;
  services: string[];
  /** Where to go after saving: the dashboard after the first setup, Profil after changes */
  returnTo: "/dashboard" | "/dashboard/profil";
};

// Vehicles are saved one by one in their own step; this stores the rest (first setup and later changes)
export async function finishCarrierOnboarding(form: CarrierForm): Promise<{ error: string }> {
  const t = await getT();
  const city = form.city.trim();
  if (city.length < 2 || !form.displayName.trim() || !form.phone.trim() || !form.services.length) {
    return { error: t("Popuni sva obavezna polja.") };
  }

  try {
    await apiFetch("/me/profile", { method: "PATCH", body: JSON.stringify({ phone: form.phone.trim(), city }) });
    await apiFetch("/me/carrier-profile", {
      method: "PATCH",
      body: JSON.stringify({
        type: form.type,
        display_name: form.displayName.trim(),
        company_id_number: form.type === "company" ? form.companyId.trim() || null : null,
        base_city: city,
        base_lat: Number(form.lat.toFixed(6)),
        base_lng: Number(form.lng.toFixed(6)),
        radius_km: form.radiusKm,
        services: form.services,
        setup_step: 4,
      }),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return { error: t("Provjeri unesene podatke.") };
    return { error: t("Snimanje nije uspjelo. Pokušaj ponovo.") };
  }

  revalidatePath("/dashboard", "layout");
  redirect(form.returnTo === "/dashboard/profil" ? "/dashboard/profil" : "/dashboard");
}
