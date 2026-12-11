import { Boxes, BrickWall, Car, Forklift, Package, Recycle, Sofa, WashingMachine, type LucideIcon } from "lucide-react";

export type RequestStatus = "open" | "has_offers" | "agreed" | "completed" | "rated" | "cancelled" | "expired";

export type TransportRequest = {
  id: number;
  category: string;
  cargo: string;
  pickup_city: string;
  dropoff_city: string;
  transport_date: string;
  transport_date_to: string | null;
  pickup_lat: string | null;
  pickup_lng: string | null;
  dropoff_lat: string | null;
  dropoff_lng: string | null;
  status: RequestStatus;
  created_at: string;
};

export const CATEGORIES: Record<string, string> = {
  moving: "Selidba",
  furniture: "Namještaj",
  appliances: "Bijela tehnika",
  construction: "Građevinski materijal",
  vehicle: "Vozilo",
  pallets: "Palete i roba",
  waste: "Odvoz otpada",
  other: "Ostalo",
};

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  moving: Boxes,
  furniture: Sofa,
  appliances: WashingMachine,
  construction: BrickWall,
  vehicle: Car,
  pallets: Forklift,
  waste: Recycle,
  other: Package,
};

export const STATUS: Record<RequestStatus, { label: string; className: string }> = {
  open: { label: "Otvoren", className: "bg-navy-50 text-navy-700" },
  has_offers: { label: "Ima ponuda", className: "bg-accent-300/40 text-navy-900" },
  agreed: { label: "Dogovoren", className: "bg-emerald-50 text-emerald-700" },
  completed: { label: "Završen", className: "bg-emerald-100 text-emerald-800" },
  rated: { label: "Ocijenjen", className: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "Otkazan", className: "bg-gray-100 text-gray-600" },
  expired: { label: "Istekao", className: "bg-gray-100 text-gray-600" },
};

/** "20.12.2026." or "20.12. – 23.12.2026." */
export function formatRange(from: string, to: string | null) {
  if (!to) return formatDate(from);
  return `${formatDate(from).slice(0, 6)} – ${formatDate(to)}`;
}

/** 2026-12-20 → 20.12.2026. */
export function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}.`;
}
