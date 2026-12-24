"use client";

import { useState } from "react";
import { useT } from "#i18n";
import { TYPICAL_FUEL_USE } from "@/lib/analytics";
import type { Vehicle } from "@/lib/carrier";
import type { Lang } from "@/lib/i18n/core";
import type { RouteLeg } from "@/lib/route";
import { VEHICLES } from "@/lib/vehicles";

type Props = {
  tour: RouteLeg;
  toPickup: RouteLeg | null;
  back: RouteLeg | null;
  vehicles: Vehicle[];
  /** Average diesel price in KM/l and the day it is from */
  diesel: { price: number; day: string } | null;
  /** The carrier's offer, if sent; the calculator starts from it */
  offerPrice: number | null;
  /** What tours like this one were agreed for on LogistiX */
  marketPrice: number | null;
  marketSamples: number;
};

export function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${m ? `${m} min` : ""}`.trim() : `${m} min`;
}

const litresUse = (v: Vehicle) => (v.fuel_l_per_100km ? Number(v.fuel_l_per_100km) : (TYPICAL_FUEL_USE[v.type] ?? 15));

/** "1.250,50"; in English "1,250.50", where a dot before three digits still counts as thousands */
function parsePrice(raw: string, lang: Lang) {
  const text = lang === "en" ? raw.replace(/[.,](?=\d{3}(?!\d))/g, "") : raw.replace(/\./g, "").replace(",", ".");
  const n = Number(text.trim());
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/**
 * What the tour costs in diesel and what is left of a price: the whole drive counts,
 * from the base to pickup, the tour, and back to the base.
 */
export function TripCalc({ tour, toPickup, back, vehicles, diesel, offerPrice, marketPrice, marketSamples }: Props) {
  const t = useT();
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? null);
  const [price, setPrice] = useState(offerPrice ? t.number(offerPrice) : "");
  const vehicle = vehicles.find((v) => v.id === vehicleId) ?? null;
  const use = vehicle ? litresUse(vehicle) : 15;
  const totalKm = tour.km + (toPickup?.km ?? 0) + (back?.km ?? 0);
  const litres = (totalKm * use) / 100;
  const fuelKm = diesel ? Math.round(litres * diesel.price) : null;
  const priceKm = parsePrice(price, t.lang);
  const left = priceKm !== null && fuelKm !== null ? priceKm - fuelKm : null;

  return (
    <section className="card flex flex-col gap-6 p-5 sm:p-6" aria-labelledby="racunica">
      <h2 id="racunica" className="text-xl font-bold text-navy-950">
        {t("Računica")}
      </h2>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-navy-500">{t("Tura, putem")}</dt>
          <dd className="text-2xl font-semibold text-navy-950 tabular-nums">{t.number(tour.km)} km</dd>
          <dd className="text-xs text-navy-500">{t("oko {time} vožnje", { time: duration(tour.minutes) })}</dd>
        </div>
        {toPickup && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-navy-500">{t("Do utovara i nazad")}</dt>
            <dd className="text-2xl font-semibold text-navy-950 tabular-nums">{t.number(toPickup.km + (back?.km ?? 0))} km</dd>
            <dd className="text-xs text-navy-500">
              {t("{a} km do utovara, {b} km nazad", { a: t.number(toPickup.km), b: t.number(back?.km ?? 0) })}
            </dd>
          </div>
        )}
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-navy-500">{t("Ukupno")}</dt>
          <dd className="text-2xl font-semibold text-navy-950 tabular-nums">{t.number(totalKm)} km</dd>
          <dd className="text-xs text-navy-500">
            {t("oko {time} za volanom", { time: duration(tour.minutes + (toPickup?.minutes ?? 0) + (back?.minutes ?? 0)) })}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-5 rounded-xl bg-navy-50 p-5 sm:p-6">
        {vehicles.length > 1 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm text-navy-500">{t("Vozilo")}</legend>
            <div className="flex flex-wrap gap-2">
              {vehicles.map((v) => (
                <label
                  key={v.id}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm has-focus-visible:outline-2 has-focus-visible:outline-accent-500 ${
                    v.id === vehicleId ? "border-navy-950 bg-surface font-medium text-navy-950" : "border-navy-100 text-navy-600 hover:border-navy-300"
                  }`}
                >
                  <input type="radio" name="calc-vehicle" className="sr-only" checked={v.id === vehicleId} onChange={() => setVehicleId(v.id)} />
                  {v.name || t(VEHICLES[v.type])}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <dt className="text-sm text-navy-500">{t("Gorivo")}</dt>
            <dd className="text-lg font-semibold text-navy-950 tabular-nums">{fuelKm !== null ? t.km(fuelKm) : "—"}</dd>
            <dd className="text-xs text-navy-500 tabular-nums">
              {t("{litres} l dizela, {use} l/100 km", { litres: t.number(Math.round(litres)), use: t.number(use) })}
              {vehicle && !vehicle.fuel_l_per_100km && ` ${t("(okvirno)")}`}
            </dd>
          </div>
          <div>
            <label htmlFor="calc-price" className="text-sm text-navy-500">
              {t("Tvoja cijena")}
            </label>
            <div className="flex items-baseline gap-1 border-b border-navy-200 focus-within:border-navy-950">
              <input
                id="calc-price"
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={t("npr. {n}", { n: 250 })}
                className="w-full bg-transparent py-0.5 text-lg font-semibold text-navy-950 tabular-nums outline-none placeholder:font-light placeholder:text-navy-300"
              />
              <span className="text-sm text-navy-500">KM</span>
            </div>
          </div>
        </dl>

        {left !== null && priceKm !== null && (
          <div className="flex flex-col gap-1 border-t border-navy-100 pt-4">
            <p className="text-sm text-navy-500">{t("Ostaje poslije goriva")}</p>
            <p className={`text-3xl font-semibold tabular-nums ${left < 0 ? "text-hot-ink" : "text-navy-950"}`}>
              {left < 0 && "−"}
              {t.km(Math.abs(left))}
            </p>
            <p className="text-xs text-navy-500 tabular-nums">
              {t("{a} KM po km ture, {b} KM po pređenom km. Putarina, amortizacija i rad nisu uračunati.", {
                a: t.number(priceKm / Math.max(tour.km, 1), 2),
                b: t.number(left / Math.max(totalKm, 1), 2),
              })}
            </p>
          </div>
        )}

        {marketPrice !== null && (
          <p className="border-t border-navy-100 pt-4 text-sm text-navy-700">
            {t("Za ovoliku udaljenost prevoznici na LogistiX-u su dogovarali oko")}{" "}
            <strong className="font-semibold text-navy-950 tabular-nums">{t.km(marketPrice)}</strong>{" "}
            <span className="text-navy-500">{t("(prosjek {n} dogovorenih tura).", { n: marketSamples })}</span>
          </p>
        )}

        {diesel && (
          <p className="text-xs text-navy-500">
            {t("Dizel {price} KM/l, prosjek BiH na dan {day}", { price: t.number(diesel.price, 2), day: diesel.day })}
          </p>
        )}
      </div>
    </section>
  );
}
