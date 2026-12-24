"use client";

import { useEffect, useRef } from "react";
import type { CircleMarker, LatLngExpression, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useT } from "#i18n";

// Hex for Leaflet; the className on each shape (stroke-*, fill-*) wins and follows the theme
const ACCENT = "#11468f";
const NAVY = "#13334c";

type Point = [number, number];

export type MapRoute = { path: Point[]; tourStart: number; tourEnd: number };

const drawVehicle = (L: typeof import("leaflet"), map: LeafletMap, at: LatLngExpression, label: string) =>
  L.circleMarker(at, { radius: 9, color: "#fff", weight: 3, fillColor: "#ff7a1a", fillOpacity: 1, className: "fill-hot stroke-surface" })
    .bindTooltip(label)
    .addTo(map);

/**
 * Pickup (navy) to dropoff (accent) and the carrier's circle when known. With a road route the tour
 * is a solid line and the drive from and back to the base a dashed gray one; without it a dashed
 * straight line.
 */
export function RouteMap({
  from,
  to,
  base,
  radiusKm,
  route,
  vehicle,
}: {
  from: Point | null;
  to: Point | null;
  base?: Point | null;
  radiusKm?: number | null;
  route?: MapRoute | null;
  /** Where the carrier's vehicle is now (tracking); moves without redrawing the map */
  vehicle?: Point | null;
}) {
  const t = useT();
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const truck = useRef<CircleMarker | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !element.current || map.current) return;
      const m = L.map(element.current, { zoomControl: false, scrollWheelZoom: false });
      map.current = m;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", className: "grayscale opacity-80 dark:invert dark:opacity-60" }).addTo(m);

      const bounds = L.latLngBounds([]);
      if (base && radiusKm) {
        L.circle(base, { radius: radiusKm * 1000, color: ACCENT, weight: 1, dashArray: "4 4", fillColor: ACCENT, fillOpacity: 0.04, className: "stroke-signal fill-signal" }).addTo(m);
        L.circleMarker(base, { radius: 3, weight: 0, fillColor: ACCENT, fillOpacity: 0.6, className: "fill-accent-500" }).bindTooltip(t("Tvoja baza")).addTo(m);
        // circle.getBounds() needs a map view first; the same box from the center works before it
        if (!from && !to) bounds.extend(L.latLng(base).toBounds(radiusKm * 2000));
      }
      if (route) {
        const empty = { color: "#7b8794", weight: 2, dashArray: "5 6", opacity: 0.9 };
        if (route.tourStart > 0) L.polyline(route.path.slice(0, route.tourStart + 1), empty).bindTooltip(t("Do utovara")).addTo(m);
        if (route.tourEnd < route.path.length - 1) L.polyline(route.path.slice(route.tourEnd), empty).bindTooltip(t("Povratak u bazu")).addTo(m);
        const tour = L.polyline(route.path.slice(route.tourStart, route.tourEnd + 1), { color: NAVY, weight: 3, lineJoin: "round", className: "stroke-navy-900" }).addTo(m);
        bounds.extend(tour.getBounds());
      } else if (from && to) L.polyline([from, to], { color: NAVY, weight: 2, dashArray: "6 6", className: "stroke-navy-900" }).addTo(m);
      if (from) {
        L.circleMarker(from, { radius: 7, color: "#fff", weight: 2, fillColor: NAVY, fillOpacity: 1, className: "fill-navy-900 stroke-surface" }).bindTooltip(t("Utovar")).addTo(m);
        bounds.extend(from);
      }
      if (to) {
        L.circleMarker(to, { radius: 7, color: "#fff", weight: 2, fillColor: ACCENT, fillOpacity: 1, className: "fill-accent-500 stroke-surface" }).bindTooltip(t("Istovar")).addTo(m);
        bounds.extend(to);
      }
      if (vehicle) {
        truck.current = drawVehicle(L, m, vehicle, t("Vozilo"));
        bounds.extend(vehicle);
      }
      if (bounds.isValid()) m.fitBounds(bounds, { padding: [40, 40], maxZoom: 11 });
      else m.setView([44.17, 17.79], 7);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      truck.current = null;
    };
    // The map is drawn once per request; the page reloads for another one
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // A new position after a refresh only moves the marker, or adds it when the carrier has just started sharing
  useEffect(() => {
    if (!vehicle) {
      truck.current?.remove();
      truck.current = null;
      return;
    }
    if (truck.current) {
      truck.current.setLatLng(vehicle);
      return;
    }
    if (!map.current) return;
    let cancelled = false;
    import("leaflet").then((L) => {
      if (!cancelled && map.current && !truck.current) truck.current = drawVehicle(L, map.current, vehicle, t("Vozilo"));
    });
    return () => {
      cancelled = true;
    };
  }, [vehicle?.[0], vehicle?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={element} className="relative isolate z-0 h-64 w-full overflow-hidden rounded-xl bg-navy-50 sm:h-80" aria-hidden />;
}
