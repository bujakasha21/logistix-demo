import type { MapPoint } from "@/components/onboarding/AreaMap";
import { findPlace } from "./places";
import type { TransportRequest } from "./requests";

/** A carrier's area: the base town, its center and how far they drive */
export type Area = {
  city: string;
  /** Center clicked on the map; null means the town's own coordinates */
  lat: number | null;
  lng: number | null;
  picked: boolean;
  radiusKm: number;
};

/** From what is saved: a center that is not the town's own was picked on the map */
export function initialArea(city: string | null, lat: number | null, lng: number | null, radiusKm: number | null): Area {
  const place = findPlace(city ?? "");
  const picked =
    lat !== null && lng !== null && (!place || Math.abs(place.lat - lat) > 0.001 || Math.abs(place.lng - lng) > 0.001);
  return { city: city ?? "", lat, lng, picked, radiusKm: radiusKm ?? 50 };
}

export function areaCenter(area: Area): [number, number] | null {
  if (area.picked && area.lat !== null && area.lng !== null) return [area.lat, area.lng];
  const place = findPlace(area.city);
  return place ? [place.lat, place.lng] : null;
}

/** Open requests on the map; one counts when its pickup or dropoff is in the circle, like on the backend */
export function requestPoints(requests: TransportRequest[]): MapPoint[] {
  return requests.flatMap((r) => {
    const ends = [
      [r.pickup_lat, r.pickup_lng],
      [r.dropoff_lat, r.dropoff_lng],
    ].flatMap(([lat, lng]) => (lat && lng ? [[Number(lat), Number(lng)] as [number, number]] : []));
    return ends.length ? [{ ends, label: `${r.pickup_city} → ${r.dropoff_city}` }] : [];
  });
}
