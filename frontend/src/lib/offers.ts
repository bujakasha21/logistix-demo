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
  };
  vehicle: Vehicle | null;
  request: TransportRequest;
  contact: Contact | null;
};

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
};

export const OFFER_STATUS: Record<OfferStatus, { label: string; className: string }> = {
  pending: { label: "Čeka odgovor", className: "bg-navy-50 text-navy-700" },
  accepted: { label: "Dogovoreno", className: "bg-emerald-50 text-emerald-700" },
  rejected: { label: "Odbijeno", className: "bg-gray-100 text-gray-600" },
  withdrawn: { label: "Povučeno", className: "bg-gray-100 text-gray-600" },
};

/** 1250 → "1.250 KM" */
export const formatKm = (price: number) => `${formatNumber(price)} KM`;
