"use client";

import { useEffect, useRef } from "react";
import type { Circle, CircleMarker, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";

const ACCENT = "#f05a28";

export function AreaMap({ lat, lng, radiusKm }: { lat: number; lng: number; radiusKm: number }) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const circle = useRef<Circle | null>(null);
  const marker = useRef<CircleMarker | null>(null);
  const latest = useRef({ lat, lng, radiusKm });

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !element.current || map.current) return;
      const { lat, lng, radiusKm } = latest.current;
      map.current = L.map(element.current, { zoomControl: false, scrollWheelZoom: false, dragging: false, doubleClickZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        className: "grayscale opacity-80",
      }).addTo(map.current);
      circle.current = L.circle([lat, lng], {
        radius: radiusKm * 1000,
        color: ACCENT,
        weight: 1.5,
        fillColor: ACCENT,
        fillOpacity: 0.08,
      }).addTo(map.current);
      marker.current = L.circleMarker([lat, lng], { radius: 4, color: ACCENT, weight: 0, fillOpacity: 1 }).addTo(map.current);
      map.current.fitBounds(L.latLng(lat, lng).toBounds(radiusKm * 2000), { padding: [12, 12] });
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      circle.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    latest.current = { lat, lng, radiusKm };
    if (!map.current || !circle.current) return;
    circle.current.setLatLng([lat, lng]).setRadius(radiusKm * 1000);
    marker.current?.setLatLng([lat, lng]);
    map.current.fitBounds(circle.current.getLatLng().toBounds(radiusKm * 2000), { padding: [12, 12] });
  }, [lat, lng, radiusKm]);

  return <div ref={element} className="h-64 w-full overflow-hidden rounded-lg bg-navy-50 sm:h-72" aria-hidden />;
}
