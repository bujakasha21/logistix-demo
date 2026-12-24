"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Package } from "lucide-react";
import { useT } from "#i18n";
import { startProgress } from "@/components/loading/ProgressLine";
import { CATEGORY_ICONS } from "@/lib/requests";
import type { Map as LeafletMap, Polyline } from "leaflet";
import "leaflet/dist/leaflet.css";

// Hex for Leaflet, same as the theme: deep navy, blue, safety orange
const DEEP = "#0e2240";
const BLUE = "#11468f";
const HOT = "#ff7a1a";

// The list beside the map shows the first few; the rest are one click away
const SHOWN = 4;

type Point = [number, number];
export type MapTour = { id: number; from: Point; to: Point; label: string; href: string };

/**
 * Every tour as a line from pickup to dropoff, with the carrier's area around their base.
 * Hovering a line (or `active` from the list beside it) lights it up in orange; a click opens it.
 */
export function ToursMap({ tours, base, radiusKm, active, onActive }: { tours: MapTour[]; base?: Point | null; radiusKm?: number | null; active: number | null; onActive: (id: number | null) => void }) {
  const t = useT();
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
        L.circleMarker(base, { radius: 5, weight: 2, color: "#fff", fillColor: HOT, fillOpacity: 1 }).bindTooltip(t("Tvoja baza")).addTo(m);
        // circle.getBounds() needs a map view first; the same box from the center works before it
        if (!tours.length) bounds.extend(L.latLng(base).toBounds(radiusKm * 2000));
      }
      for (const tour of tours) {
        const line = L.polyline([tour.from, tour.to], { color: DEEP, weight: 3, opacity: 0.75, className: "dark:[&[stroke='#0e2240']]:stroke-white" }).bindTooltip(tour.label, { sticky: true }).addTo(m);
        line.on("mouseover", () => onActive(tour.id));
        line.on("mouseout", () => onActive(null));
        line.on("click", () => {
          startProgress();
          router.push(tour.href);
        });
        lines.current.set(tour.id, line);
        L.circleMarker(tour.from, { radius: 4, weight: 2, color: "#fff", fillColor: DEEP, fillOpacity: 1, interactive: false }).addTo(m);
        L.circleMarker(tour.to, { radius: 4, weight: 2, color: "#fff", fillColor: BLUE, fillOpacity: 1, interactive: false }).addTo(m);
        bounds.extend(tour.from).extend(tour.to);
      }
      if (bounds.isValid()) m.fitBounds(bounds, { padding: [32, 32], maxZoom: 10 });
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

  return <div ref={element} className="relative isolate z-0 h-72 w-full bg-navy-50 lg:h-full lg:min-h-96" aria-hidden />;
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
 * The live picture of the area, like a tracking board: the map in a card of its own,
 * the first tours in another one beside it (on a phone below).
 * Hovering a row or a line lights up the same tour in both.
 */
export function ToursCard({ title, items, base, radiusKm, more }: { title: string; items: TourItem[]; base?: Point | null; radiusKm?: number | null; more: { href: string; label: string } }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" aria-labelledby="mapa-tura">
      <div className="card overflow-hidden">
        <ToursMap tours={items} base={base} radiusKm={radiusKm} active={active} onActive={setActive} />
      </div>
      <div className="card flex flex-col gap-3 p-3 sm:p-4">
        <h2 id="mapa-tura" className="flex items-center gap-2.5 px-3 pt-2 text-lg font-semibold text-navy-950">
          <span className="relative flex size-2.5" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-hot opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-hot" />
          </span>
          {title}
        </h2>
        <ul className="flex flex-col gap-1">
          {items.slice(0, SHOWN).map((t) => {
            const Icon = CATEGORY_ICONS[t.category] ?? Package;
            return (
              <li key={t.id}>
                <Link
                  href={t.href}
                  onMouseEnter={() => setActive(t.id)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(t.id)}
                  onBlur={() => setActive(null)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${active === t.id ? "bg-hot-50" : ""}`}
                >
                  <Icon className={`size-5 shrink-0 transition-colors ${active === t.id ? "text-hot-ink" : "text-navy-500"}`} strokeWidth={1.75} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-navy-950">
                      {t.pickup} → {t.dropoff}
                    </span>
                    <span className="block truncate text-sm text-navy-500">
                      {t.note && <span className="font-medium text-hot-ink">{t.note}, </span>}
                      {t.date}
                    </span>
                  </span>
                  {t.status && <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.status.className}`}>{t.status.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href={more.href} className="group inline-flex items-center gap-1.5 mt-auto self-start px-3 pb-2 text-sm font-semibold text-accent-ink">
          {more.label}
          {items.length > SHOWN && ` (${items.length})`}
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
