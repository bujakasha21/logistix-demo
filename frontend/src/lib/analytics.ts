import { msg, type T } from "./i18n/core";

export type MonthStats = { month: string; offers: number; jobs: number; earned_km: number };

export type CarrierStats = {
  offers_sent: number;
  offers_pending: number;
  offers_accepted: number;
  offers_rejected: number;
  acceptance_rate: number | null;
  jobs_done: number;
  jobs_upcoming: number;
  earned_km: number;
  upcoming_km: number;
  avg_job_km: number | null;
  months: MonthStats[];
};

export type FuelKind = "diesel" | "petrol95" | "petrol98" | "lpg";

export type FuelPrices = {
  day: string;
  source_url: string;
  prices: Partial<Record<FuelKind, string>>;
  previous: Partial<Record<FuelKind, string>>;
  diesel_history: [string, string][];
};

export const FUEL_LABEL: Record<FuelKind, string> = {
  diesel: msg("Dizel"),
  petrol95: msg("Benzin 95"),
  petrol98: msg("Benzin 98"),
  lpg: msg("Autoplin"),
};

const MONTHS = ["januar", "februar", "mart", "april", "maj", "juni", "juli", "avgust", "septembar", "oktobar", "novembar", "decembar"];

const ENGLISH_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12" → "decembar 2026" (long) or "dec" (short) */
export function monthName(t: T, key: string, short = false) {
  const [year, month] = key.split("-").map(Number);
  const name = (t.lang === "en" ? ENGLISH_MONTHS : MONTHS)[month - 1];
  return short ? name.slice(0, 3) : `${name} ${year}`;
}

/**
 * Typical diesel use when the carrier has not set it for the vehicle, in L/100 km.
 * Rough values for a loaded vehicle; the carrier can enter their own under Vozila.
 */
export const TYPICAL_FUEL_USE: Record<string, number> = {
  van: 10,
  truck: 18,
  tarp_truck: 20,
  semi: 32,
  car_trailer: 14,
  refrigerated: 22,
};
