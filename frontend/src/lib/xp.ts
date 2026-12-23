import { distanceKm } from "./geo";
import { deliveredAt, type Offer } from "./offers";

// Points for fun, for both sides of a job. Worked out from the unloaded jobs each time, nothing is stored.
const PER_JOB = 100;
const PER_LEVEL = 500;

/** A job's points: 100 and one for every kilometre between the two places (straight line) */
export function jobXp({ request: r }: Offer) {
  if (!r.pickup_lat || !r.pickup_lng || !r.dropoff_lat || !r.dropoff_lng) return PER_JOB;
  return PER_JOB + Math.round(distanceKm([Number(r.pickup_lat), Number(r.pickup_lng)], [Number(r.dropoff_lat), Number(r.dropoff_lng)]));
}

export type Standing = { total: number; level: number; /** 0 to 1, the way through this level */ progress: number; /** Points to the next level */ missing: number };

export function standing(total: number): Standing {
  const into = total % PER_LEVEL;
  return { total, level: Math.floor(total / PER_LEVEL) + 1, progress: into / PER_LEVEL, missing: PER_LEVEL - into };
}

/** All points from finished jobs; with `until`, as it stood at that moment */
export const totalXp = (offers: Offer[], until = Infinity) =>
  offers.filter((o) => o.status === "accepted" && Date.parse(deliveredAt(o) ?? "") <= until).reduce((sum, o) => sum + jobXp(o), 0);

export type Reward = { gained: number; before: Standing; after: Standing };

/** What finishing this job brought */
export function rewardFor(offer: Offer, offers: Offer[]): Reward {
  const gained = jobXp(offer);
  const total = totalXp(offers, Date.parse(deliveredAt(offer)!));
  return { gained, before: standing(total - gained), after: standing(total) };
}
