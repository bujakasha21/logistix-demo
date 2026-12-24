"use client";

import { useEffect, useRef } from "react";
import type { Circle, CircleMarker, LayerGroup, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { distanceKm } from "@/lib/geo";

// Hex for Leaflet; the className on each shape (stroke-*, fill-*) wins and follows the theme
const ACCENT = "#11468f";
const NAVY = "#13334c";
// Whole BiH, for when there is no center yet
const BIH: [number, number] = [44.17, 17.79];

/** An open request: its pickup and dropoff, as far as their places are known */
export type MapPoint = { ends: [number, number][]; label: string };

export const covers = (center: [number, number], radiusKm: number, p: MapPoint) => p.ends.some((end) => distanceKm(center, end) <= radiusKm);

/**
 * The carrier's area: a circle around the base. Clicking the map moves the center (onPick);
 * points are open requests, accent-colored when the circle covers them.
 */
export function AreaMap({
  lat,
  lng,
  radiusKm,
  points = [],
  onPick,
}: {
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  points?: MapPoint[];
  onPick?: (lat: number, lng: number) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const circle = useRef<Circle | null>(null);
  const marker = useRef<CircleMarker | null>(null);
  const dots = useRef<LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const latest = useRef({ lat, lng, radiusKm, points, onPick });

  const draw = () => {
    const L = leaflet.current;
    if (!L || !map.current) return;
    const { lat, lng, radiusKm, points } = latest.current;
    const center: [number, number] | null = lat !== null && lng !== null ? [lat, lng] : null;

    circle.current?.remove();
    marker.current?.remove();
    dots.current?.clearLayers();
    if (center) {
      circle.current = L.circle(center, { radius: radiusKm * 1000, color: ACCENT, weight: 1.5, fillColor: ACCENT, fillOpacity: 0.08, className: "stroke-signal fill-signal" }).addTo(map.current);
      marker.current = L.circleMarker(center, { radius: 5, color: "#fff", weight: 2, fillColor: ACCENT, fillOpacity: 1, className: "fill-accent-500 stroke-surface" }).addTo(map.current);
      map.current.fitBounds(L.latLng(center).toBounds(radiusKm * 2000), { padding: [16, 16] });
    } else {
      map.current.setView(BIH, 7);
    }
    for (const p of points) {
      const inside = center !== null && covers(center, radiusKm, p);
      for (const end of p.ends) {
        L.circleMarker(end, { radius: 4, weight: 0, fillColor: inside ? ACCENT : NAVY, fillOpacity: inside ? 1 : 0.45, className: inside ? "fill-accent-500" : "fill-navy-900" })
          .bindTooltip(p.label)
          .addTo(dots.current!);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !element.current || map.current) return;
      leaflet.current = L;
      map.current = L.map(element.current, { zoomControl: false, scrollWheelZoom: false, doubleClickZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", className: "grayscale opacity-80 dark:invert dark:opacity-60" }).addTo(map.current);
      dots.current = L.layerGroup().addTo(map.current);
      map.current.on("click", (e) => latest.current.onPick?.(e.latlng.lat, e.latlng.lng));
      draw();
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    latest.current = { lat, lng, radiusKm, points, onPick };
    draw();
  }, [lat, lng, radiusKm, points, onPick]);

  return <div ref={element} className={`relative isolate z-0 h-72 w-full overflow-hidden rounded-xl bg-navy-50 sm:h-80 ${onPick ? "cursor-crosshair" : ""}`} aria-hidden />;
}
