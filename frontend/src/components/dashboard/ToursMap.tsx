"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package } from "lucide-react";
import { startProgress } from "@/components/loading/ProgressLine";
import { CATEGORY_ICONS } from "@/lib/requests";
import type { Map as LeafletMap, Polyline } from "leaflet";
import "leaflet/dist/leaflet.css";

// Hex for Leaflet, same as the theme: deep navy, blue, safety orange
const DEEP = "#0e2240";
const BLUE = "#11468f";
const HOT = "#ff7a1a";

type Point = [number, number];
export type MapTour = { id: number; from: Point; to: Point; label: string; href: string };

/**
 * Every tour as a line from pickup to dropoff, with the carrier's area around their base.
 * Hovering a line (or `active` from the list beside it) lights it up in orange; a click opens it.
 */
export function ToursMap({ tours, base, radiusKm, active, onActive }: { tours: MapTour[]; base?: Point | null; radiusKm?: number | null; active: number | null; onActive: (id: number | null) => void }) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const lines = useRef(new Map<number, Polyline>());
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !element.current || map.current) return;
      const m = L.map(element.current, { zoomControl: false, scrollWheelZoom: false, attributionControl: true });
      map.current = m;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", className: "grayscale opacity-70 dark:invert dark:opacity-50" }).addTo(m);

      const bounds = L.latLngBounds([]);
      if (base && radiusKm) {
        L.circle(base, { radius: radiusKm * 1000, color: HOT, weight: 1, dashArray: "4 4", fillColor: HOT, fillOpacity: 0.05 }).addTo(m);
        L.circleMarker(base, { radius: 5, weight: 2, color: "#fff", fillColor: HOT, fillOpacity: 1 }).bindTooltip("Tvoja baza").addTo(m);
        // circle.getBounds() needs a map view first; the same box from the center works before it
        if (!tours.length) bounds.extend(L.latLng(base).toBounds(radiusKm * 2000));
      }
      for (const t of tours) {
        const line = L.polyline([t.from, t.to], { color: DEEP, weight: 3, opacity: 0.75 }).bindTooltip(t.label, { sticky: true }).addTo(m);
        line.on("mouseover", () => onActive(t.id));
        line.on("mouseout", () => onActive(null));
        line.on("click", () => {
          startProgress();
          router.push(t.href);
        });
        lines.current.set(t.id, line);
        L.circleMarker(t.from, { radius: 4, weight: 2, color: "#fff", fillColor: DEEP, fillOpacity: 1, interactive: false }).addTo(m);
        L.circleMarker(t.to, { radius: 4, weight: 2, color: "#fff", fillColor: BLUE, fillOpacity: 1, interactive: false }).addTo(m);
        bounds.extend(t.from).extend(t.to);
      }
      if (bounds.isValid()) m.fitBounds(bounds, { padding: [24, 24], maxZoom: 10 });
      else m.setView([44.17, 17.79], 7);
    });
    const drawn = lines.current;
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      drawn.clear();
    };
    // Drawn once; the dashboard reloads for new data
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Light up the active tour
  useEffect(() => {
    lines.current.forEach((line, id) => {
      const on = id === active;
      line.setStyle({ color: on ? HOT : DEEP, weight: on ? 5 : 3, opacity: on ? 1 : active === null ? 0.75 : 0.35 });
      if (on) line.bringToFront();
    });
  }, [active]);

  return <div ref={element} className="relative isolate z-0 h-72 w-full bg-navy-50 lg:h-full lg:min-h-80" aria-hidden />;
}

/** One row beside the map; everything already formatted on the server */
export type TourItem = MapTour & {
  pickup: string;
  dropoff: string;
  category: string;
  date: string;
  /** "49 km od tebe" for carriers */
  note: string | null;
  status: { label: string; className: string } | null;
};

/**
 * The live picture of the area, like a tracking board: tours on the map, the nearest ones beside it.
 * Hovering a row or a line lights up the same tour in both.
 */
export function ToursCard({ title, items, base, radiusKm, more }: { title: string; items: TourItem[]; base?: Point | null; radiusKm?: number | null; more: { href: string; label: string } }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <section className="card overflow-hidden" aria-labelledby="mapa-tura">
      <div className="flex items-center justify-between gap-4 border-b border-navy-100 px-5 py-4">
        <h2 id="mapa-tura" className="flex items-center gap-2 text-lg font-semibold text-navy-950">
          <span className="relative flex size-2.5" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-hot opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-hot" />
          </span>
          {title}
        </h2>
        <Link href={more.href} className="text-sm font-medium text-accent-ink hover:underline">
          {more.label}
        </Link>
      </div>
      <div className="grid lg:grid-cols-[1.5fr_1fr]">
        <ToursMap tours={items} base={base} radiusKm={radiusKm} active={active} onActive={setActive} />
        <ul className="flex flex-col divide-y divide-navy-100 lg:max-h-96 lg:overflow-y-auto lg:border-l lg:border-navy-100">
          {items.map((t) => {
            const Icon = CATEGORY_ICONS[t.category] ?? Package;
            return (
              <li key={t.id}>
                <Link
                  href={t.href}
                  onMouseEnter={() => setActive(t.id)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(t.id)}
                  onBlur={() => setActive(null)}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors ${active === t.id ? "bg-hot-50" : "hover:bg-navy-50"}`}
                >
                  <span className={`grid size-10 shrink-0 place-items-center ${active === t.id ? "bg-hot text-on-hot" : "bg-navy-50 text-navy-700"}`}>
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-navy-950">
                      {t.pickup} → {t.dropoff}
                    </span>
                    <span className="block truncate text-xs text-navy-500">
                      {t.note && <span className="font-medium text-hot-ink">{t.note}, </span>}
                      {t.date}
                    </span>
                  </span>
                  {t.status && <span className={`shrink-0 px-2 py-0.5 text-xs font-semibold ${t.status.className}`}>{t.status.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
