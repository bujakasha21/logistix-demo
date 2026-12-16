import "server-only";
import { cache } from "react";
import { ApiError, apiFetch } from "./session";

export type CarrierType = "individual" | "company";

export type CarrierProfile = {
  type: CarrierType;
  display_name: string | null;
  company_id_number: string | null;
  company_verified: boolean;
  base_city: string | null;
  base_lat: number | null;
  base_lng: number | null;
  radius_km: number | null;
  services: string[];
  ride_mails: boolean;
  setup_step: number;
};

export type Vehicle = {
  id: number;
  type: string;
  name: string | null;
  image: string | null;
  payload_kg: number;
  volume_m3: string | number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  has_lift: boolean;
  fuel_l_per_100km: string | number | null;
};

export type VehicleInput = Omit<Vehicle, "id">;

/** null while the backend routes from docs/zadatak-backend.md do not exist yet. */
export const getCarrierProfile = cache(async () => {
  try {
    return await apiFetch<CarrierProfile>("/me/carrier-profile");
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return null;
    throw error;
  }
});

export async function getVehicles() {
  try {
    return await apiFetch<Vehicle[]>("/me/vehicles");
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return [];
    throw error;
  }
}
