import { Boxes, BrickWall, Car, Forklift, Package, Recycle, Snowflake, Sofa, WashingMachine, type LucideIcon } from "lucide-react";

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
  size: RequestSize | null;
  weight_kg: number | null;
  budget_km: number | null;
  /** 0 = ground floor */
  pickup_floor: number | null;
  /** null = not said */
  pickup_elevator: boolean | null;
  dropoff_floor: number | null;
  dropoff_elevator: boolean | null;
  needs_help: boolean;
  /** Carriers see it first and are told it is urgent */
  urgent: boolean;
  /** Auction: until then carriers see the lowest price and may go under it; budget_km is the starting price */
  auction_ends_at: string | null;
  photos: string[];
  /** Private request: only this carrier sees it */
  target_carrier_id: string | null;
};

export type RequestSize = keyof typeof SIZES;

export const SIZES = {
  one_item: "Jedan komad",
  few_items: "Nekoliko komada",
  studio: "Garsonjera",
  one_bedroom: "Jednosoban stan",
  two_bedroom: "Dvosoban stan",
  three_plus: "Trosoban ili veći",
  house: "Kuća",
} as const;

export const MAX_PHOTOS = 5;

/** "Prizemlje", "3. sprat, bez lifta" */
export function floorText(floor: number | null, elevator: boolean | null) {
  if (floor === null) return null;
  const where = floor === 0 ? "Prizemlje" : `${floor}. sprat`;
  if (floor === 0 || elevator === null) return where;
  return `${where}, ${elevator ? "ima lift" : "bez lifta"}`;
}

export const CATEGORIES: Record<string, string> = {
  moving: "Selidba",
  furniture: "Namještaj",
  appliances: "Bijela tehnika",
  construction: "Građevinski materijal",
  vehicle: "Vozilo",
  pallets: "Palete i roba",
  waste: "Odvoz otpada",
  chilled: "Hlađeno i smrznuto",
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
  chilled: Snowflake,
  other: Package,
};

export const STATUS: Record<RequestStatus, { label: string; className: string }> = {
  open: { label: "Otvoren", className: "bg-navy-100 text-navy-800" },
  has_offers: { label: "Ima ponuda", className: "bg-hot-50 text-hot-ink" },
  agreed: { label: "Dogovoren", className: "bg-accent-50 text-accent-ink" },
  completed: { label: "Završen", className: "bg-accent-500 text-white" },
  rated: { label: "Ocijenjen", className: "bg-accent-500 text-white" },
  cancelled: { label: "Otkazan", className: "bg-navy-50 text-navy-500" },
  expired: { label: "Istekao", className: "bg-navy-50 text-navy-500" },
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

export const AUCTION_HOURS = [24, 48, 72] as const;

/** "još 1 d 4 h", "još 3 h 20 min"; null once it is over */
export function auctionLeft(endsAt: string, now = Date.now()): string | null {
  const minutes = Math.floor((new Date(endsAt).getTime() - now) / 60_000);
  if (minutes <= 0) return null;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return `još ${days} d ${hours} h`;
  if (hours) return `još ${hours} h ${minutes % 60} min`;
  return `još ${minutes} min`;
}
