import "server-only";

type Point = [number, number];

export type RouteLeg = { km: number; minutes: number };

export type DrivingRoute = {
  /** [lat, lng] along the road, for the map */
  path: Point[];
  /** Index in `path` where the tour itself starts and ends (before is the drive to pickup, after the drive back) */
  tourStart: number;
  tourEnd: number;
  toPickup: RouteLeg | null;
  tour: RouteLeg;
  back: RouteLeg | null;
};

const OSRM = "https://router.project-osrm.org/route/v1/driving";

const leg = (l: { distance: number; duration: number }): RouteLeg => ({
  km: Math.round(l.distance / 1000),
  minutes: Math.round(l.duration / 60),
});

/**
 * Road route base → pickup → dropoff → base (or just pickup → dropoff without a base),
 * from the public OSRM server on OpenStreetMap data. Cached for a week per set of points;
 * null when the service does not answer, so the page still works without it.
 */
export async function drivingRoute(from: Point, to: Point, base: Point | null): Promise<DrivingRoute | null> {
  const stops = base ? [base, from, to, base] : [from, to];
  // OSRM wants lng,lat; five decimals is about a metre
  const coords = stops.map(([lat, lng]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(";");
  try {
    const response = await fetch(`${OSRM}/${coords}?overview=full&geometries=geojson&steps=false`, {
      next: { revalidate: 7 * 24 * 3600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const route = data.routes?.[0];
    if (data.code !== "Ok" || !route) return null;
    const path: Point[] = route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]);
    const legs: RouteLeg[] = route.legs.map(leg);

    if (!base) return { path, tourStart: 0, tourEnd: path.length - 1, toPickup: null, tour: legs[0], back: null };
    // Waypoints snap onto the road; find where pickup and dropoff fall on the path
    const [, pickup, dropoff] = data.waypoints.map((w: { location: [number, number] }) => [w.location[1], w.location[0]] as Point);
    const nearest = (p: Point, after: number) => {
      let best = after;
      for (let i = after; i < path.length; i++) {
        const d = (path[i][0] - p[0]) ** 2 + (path[i][1] - p[1]) ** 2;
        if (d < (path[best][0] - p[0]) ** 2 + (path[best][1] - p[1]) ** 2) best = i;
        if (d === 0) break;
      }
      return best;
    };
    const tourStart = nearest(pickup, 0);
    return { path, tourStart, tourEnd: nearest(dropoff, tourStart), toPickup: legs[0], tour: legs[1], back: legs[2] };
  } catch {
    return null;
  }
}

type Ends = { pickup_lat: string | null; pickup_lng: string | null; dropoff_lat: string | null; dropoff_lng: string | null };

/** Pickup → dropoff by road for the customer's maps: only what the map draws, never the carrier's base */
export async function customerRoute(r: Ends): Promise<Pick<DrivingRoute, "path" | "tourStart" | "tourEnd"> | null> {
  if (!r.pickup_lat || !r.pickup_lng || !r.dropoff_lat || !r.dropoff_lng) return null;
  const route = await drivingRoute([Number(r.pickup_lat), Number(r.pickup_lng)], [Number(r.dropoff_lat), Number(r.dropoff_lng)], null);
  return route && { path: route.path, tourStart: route.tourStart, tourEnd: route.tourEnd };
}
