import type { Vehicle } from "./carrier";
import { formatNumber } from "./format";
import type { TransportRequest } from "./requests";

export type OfferStatus = "pending" | "accepted" | "rejected" | "withdrawn";

/** The other side's details, sent only once an offer is accepted */
export type Contact = { name: string; phone: string | null; email: string };

export type Offer = {
  id: number;
  status: OfferStatus;
  price_km: number;
  message: string | null;
  created_at: string;
  carrier: {
    user_id: string;
    display_name: string;
    avatar_url: string | null;
    type: "individual" | "company";
    company_verified: boolean;
    base_city: string | null;
    /** Published ratings from customers */
    rating_average: number | null;
    rating_count: number;
  };
  vehicle: Vehicle | null;
  request: TransportRequest;
  contact: Contact | null;
  /** The day both sides confirmed; price_km is then the agreed price */
  agreed_date: string | null;
  /** Agreed jobs only */
  tracking: Tracking | null;
};

export type TrackingStage = "started" | "loaded" | "on_the_way" | "delivered";

export type Tracking = {
  steps: { stage: TrackingStage; at: string }[];
  /** Only while the job is on the road */
  lat: string | null;
  lng: string | null;
  seen_at: string | null;
  /** The vehicle stands still, reported by the carrier */
  problem: Problem | null;
};

export type ProblemKind = "breakdown" | "tyre" | "accident" | "other";

export type Problem = { kind: ProblemKind; note: string | null; at: string };

/** The steps in order: what the carrier presses, and what the timeline says once done */
export const STAGES: { stage: TrackingStage; action: string; done: string }[] = [
  { stage: "started", action: "Krenuo sam po robu", done: "Prevoznik je krenuo po robu" },
  { stage: "loaded", action: "Roba je utovarena", done: "Roba je utovarena" },
  { stage: "on_the_way", action: "Krećem prema istovaru", done: "Roba je na putu" },
  { stage: "delivered", action: "Roba je istovarena", done: "Roba je istovarena" },
];

/** Between the two ends: the vehicle may be on the map */
export const ON_ROAD = new Set<string>(["started", "loaded", "on_the_way"]);

/** When the goods were unloaded, null before that */
export const deliveredAt = (offer: Offer) => offer.tracking?.steps.find((s) => s.stage === "delivered")?.at ?? null;

/** A finished job stays under Praćenje this long, as a confirmation */
const CONFIRMED_FOR_MS = 24 * 3600 * 1000;

/** The job finished last, if that was in the last day */
export const justDelivered = (offers: Offer[], now = Date.now()) =>
  offers
    .filter((o) => o.status === "accepted" && now - Date.parse(deliveredAt(o) ?? "") < CONFIRMED_FOR_MS)
    .sort((a, b) => Date.parse(deliveredAt(b)!) - Date.parse(deliveredAt(a)!))
    .at(0);

/** Jobs still to track: agreed and not delivered yet */
export const inProgress = (offers: Offer[]) => offers.filter((o) => o.status === "accepted" && !deliveredAt(o));

/** Between the first step and delivery */
export const onRoad = (offer: Offer) => ON_ROAD.has(offer.tracking?.steps.at(-1)?.stage ?? "");

/** Whether any of them is on the road right now */
export const anyOnRoad = (offers: Offer[]) => offers.some(onRoad);

export type RequestDetail = TransportRequest & {
  is_mine: boolean;
  customer_name: string;
  distance_km: number | null;
  pending_offers: number;
  my_offer: Offer | null;
  /** KM per straight-line km agreed on LogistiX; null until there are enough jobs */
  market_price_per_km: string | null;
  market_samples: number;
  /** This carrier's agreed jobs on overlapping days */
  clashing_jobs: number;
  /** Auction only: the lowest waiting price, without who sent it */
  lowest_price_km: number | null;
};

export const OFFER_STATUS: Record<OfferStatus, { label: string; className: string }> = {
  pending: { label: "Čeka odgovor", className: "bg-hot-50 text-hot-ink" },
  accepted: { label: "Dogovoreno", className: "bg-accent-50 text-accent-ink" },
  rejected: { label: "Odbijeno", className: "bg-navy-50 text-navy-500" },
  withdrawn: { label: "Povučeno", className: "bg-navy-50 text-navy-500" },
};

/** 1250 → "1.250 KM" */
export const formatKm = (price: number) => `${formatNumber(price)} KM`;

/** Whole marks; "1.250" is a thousand two hundred fifty. Null if it is not a price between 1 and 100.000 */
export function parsePrice(raw: string) {
  const text = raw.trim().replace(/\s/g, "").replace(/km$/i, "");
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(text)) return null;
  const value = Number(text.replaceAll(".", ""));
  return value > 0 && value <= 100000 ? value : null;
}
