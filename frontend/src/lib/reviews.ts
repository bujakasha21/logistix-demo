import type { T } from "./i18n/core";

export type Review = {
  id: number;
  offer_id: number;
  happened: boolean;
  rating: number | null;
  comment: string | null;
  created_at: string;
  /** The other person in it: the author of a received review, the subject of a given one */
  other_name: string;
  pickup_city: string;
  dropoff_city: string;
  agreed_date: string | null;
};

export type MyReviews = {
  received: Review[];
  given: Review[];
  /** Received but not shown yet: the viewer has not rated back and 14 days have not passed */
  hidden: number;
  average: number | null;
  count: number;
};

/** 4.5 → "4,5", English "4.5" */
export const formatRating = (t: T, value: number) => (t.lang === "en" ? value.toFixed(1) : value.toFixed(1).replace(".", ","));
