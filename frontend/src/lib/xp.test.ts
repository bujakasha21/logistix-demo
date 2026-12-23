import { describe, expect, it } from "vitest";
import type { Offer } from "./offers";
import { jobXp, rewardFor, standing, totalXp } from "./xp";

const job = (at: string | null, km = true) =>
  ({
    status: "accepted",
    request: km ? { pickup_lat: "44.5384", pickup_lng: "18.6671", dropoff_lat: "44.7722", dropoff_lng: "17.1910" } : {},
    tracking: { steps: at ? [{ stage: "delivered", at }] : [] },
  }) as unknown as Offer;

describe("xp", () => {
  it("gives 100 for a job and one for each kilometre", () => {
    expect(jobXp(job(null))).toBe(220);
    expect(jobXp(job(null, false))).toBe(100);
  });
  it("counts only unloaded jobs", () => {
    expect(totalXp([job("2026-12-20T10:00:00Z"), job(null)])).toBe(220);
    expect(totalXp([])).toBe(0);
  });
  it("starts a new level every 500", () => {
    expect(standing(0)).toEqual({ total: 0, level: 1, progress: 0, missing: 500 });
    expect(standing(500)).toEqual({ total: 500, level: 2, progress: 0, missing: 500 });
    expect(standing(660)).toEqual({ total: 660, level: 2, progress: 0.32, missing: 340 });
  });
  it("shows the standing as it was when that job ended", () => {
    const jobs = ["2026-12-20T10:00:00Z", "2026-12-21T10:00:00Z", "2026-12-22T10:00:00Z"].map((at) => job(at));
    const last = rewardFor(jobs[2], jobs);
    expect([last.gained, last.before.level, last.after.level, last.after.total]).toEqual([220, 1, 2, 660]);
    expect(rewardFor(jobs[0], jobs).after.total).toBe(220);
  });
});
