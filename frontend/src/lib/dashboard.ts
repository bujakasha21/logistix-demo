import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ApiError, apiFetch } from "./session";
import type { CarrierStats, FuelPrices } from "./analytics";
import type { Offer, OfferStatus, RequestDetail } from "./offers";
import type { Conversation, Thread } from "./messages";
import type { MyReviews } from "./reviews";
import type { TransportRequest } from "./requests";
import type { Vehicle } from "./carrier";
import type { NotificationList } from "./notifications";

export type CarrierCard = {
  user_id: string;
  display_name: string;
  type: "individual" | "company";
  company_verified: boolean;
  base_city: string | null;
  radius_km: number | null;
  services: string[];
  vehicles: string[];
  max_payload_kg: number | null;
  avatar_url: string | null;
};

export type PublicReview = { rating: number; comment: string | null; author_name: string; pickup_city: string; dropoff_city: string; created_at: string };

/** A carrier's public profile; vehicles are the full rows here */
export type CarrierPublic = Omit<CarrierCard, "vehicles"> & {
  vehicles: Vehicle[];
  base_lat: string | null;
  base_lng: string | null;
  member_since: string;
  completed_jobs: number;
  rating: number | null;
  rating_count: number;
  reviews: PublicReview[];
};

export async function getCarrierPublic(id: string) {
  try {
    return await apiFetch<CarrierPublic>(`/carriers/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export type MyStats = { requests_total: number; requests_open: number; completed_jobs: number; vehicles: number };

export type NearbyRequest = TransportRequest & { distance_km: number; my_offer_status: OfferStatus | null };
export type MyRequest = TransportRequest & { pending_offers: number };

export const getNearbyRequests = () => apiFetch<NearbyRequest[]>("/requests/nearby");
export const getOpenRequests = () => apiFetch<TransportRequest[]>("/requests/open?limit=20");
export const getCarriers = () => apiFetch<CarrierCard[]>("/carriers?limit=20");
/** waiting_until: an agreed transport that has to pass before the account can be deleted */
export const getDeletionStatus = () => apiFetch<{ waiting_until: string | null }>("/me/deletion");
export const getMyStats = () => apiFetch<MyStats>("/me/stats");
export const getMyRequests = () => apiFetch<MyRequest[]>("/requests/mine");
export const getMyOffers = () => apiFetch<Offer[]>("/me/offers");
/** A request page; a missing or closed request is a 404 page, not an error */
export async function getRequestDetail(id: number) {
  if (!Number.isInteger(id) || id <= 0) notFound();
  try {
    return await apiFetch<RequestDetail>(`/requests/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
export const getRequestOffers = (id: number) => apiFetch<Offer[]>(`/requests/${id}/offers`);
export const getCarrierStats = () => apiFetch<CarrierStats>("/me/carrier-stats");
export const getFuelPrices = () => apiFetch<FuelPrices | null>("/fuel-prices/latest");
export type ReturnTrip = TransportRequest & { from_dropoff_km: number; to_base_km: number };
/** An empty drive the carrier announced, with the open requests on the way */
export type EmptyTrip = {
  id: number;
  from_city: string;
  to_city: string;
  date_from: string;
  date_to: string | null;
  rides: (TransportRequest & { detour_km: number; my_offer_status: OfferStatus | null })[];
};
export const getEmptyTrips = () => apiFetch<EmptyTrip[]>("/me/trips");
export const getReturnTrips = (id: number) => apiFetch<ReturnTrip[]>(`/requests/${id}/return-trips`);

export const getConversations = () => apiFetch<Conversation[]>("/me/conversations");
export const getUnread = cache(() => apiFetch<{ count: number }>("/me/unread"));

/** A conversation the user is one side of; anything else is a 404 page */
export async function getThread(offerId: number) {
  if (!Number.isInteger(offerId) || offerId <= 0) notFound();
  try {
    return await apiFetch<Thread>(`/offers/${offerId}/messages`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

/** Agreed jobs whose day is over and the user has not rated yet */
export type DueReview = { offer: Offer; as_customer: boolean; other_name: string };
export const getNotifications = () => apiFetch<NotificationList>("/me/notifications");
export const getDueReviews = cache(() => apiFetch<DueReview[]>("/me/reviews/due"));
/** Null: notifications on devices are not set up on the server */
export const getPushKey = cache(() => apiFetch<{ key: string | null }>("/me/push/key").then((r) => r.key, () => null));
export const getMyReviews = () => apiFetch<MyReviews>("/me/reviews");
