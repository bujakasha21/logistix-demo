import "server-only";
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
  setup_step: number;
};

export type Vehicle = {
  id: number;
  type: string;
  payload_kg: number;
  has_lift: boolean;
};

/** null while the backend routes from docs/zadatak-backend.md do not exist yet. */
export async function getCarrierProfile() {
  try {
    return await apiFetch<CarrierProfile>("/me/carrier-profile");
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return null;
    throw error;
  }
}

export async function getVehicles() {
  try {
    return await apiFetch<Vehicle[]>("/me/vehicles");
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return [];
    throw error;
  }
}
