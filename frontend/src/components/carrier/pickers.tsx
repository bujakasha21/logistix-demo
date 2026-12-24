"use client";

import dynamic from "next/dynamic";
import { useT } from "#i18n";
import { Building2, MousePointerClick, Package, UserRound } from "lucide-react";
import { CityInput } from "@/components/form/CityInput";
import { Tile, pillClass } from "@/components/form/controls";
import { covers, type MapPoint } from "@/components/onboarding/AreaMap";
import { labelClass } from "@/components/ui";
import { areaCenter, type Area } from "@/lib/area";
import type { CarrierType } from "@/lib/carrier";
import { findPlace } from "@/lib/places";
import { CATEGORIES, CATEGORY_ICONS } from "@/lib/requests";

const AreaMap = dynamic(() => import("@/components/onboarding/AreaMap").then((m) => m.AreaMap), {
  ssr: false,
  loading: () => <div className="h-72 rounded-xl bg-navy-50 sm:h-80" />,
});

const fieldError = (error?: string) => error && <p className="text-sm text-hot-ink">{error}</p>;

/* Shared by the carrier setup steps and the Profil page */

export function CarrierTypeTiles({ value, onChange, error }: { value: CarrierType | null; onChange: (type: CarrierType) => void; error?: string }) {
  const t = useT();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{t("Vrsta prevoznika")}</legend>
      <div className="grid grid-cols-2 gap-3">
        <Tile
          icon={UserRound}
          label={t("Fizičko lice")}
          text={t("Voziš sam, svojim vozilom")}
          input={<input id="type-individual" type="radio" name="type" className="sr-only" checked={value === "individual"} onChange={() => onChange("individual")} />}
        />
        <Tile
          icon={Building2}
          label={t("Firma")}
          text={t("Imaš registrovanu firmu")}
          input={<input type="radio" name="type" className="sr-only" checked={value === "company"} onChange={() => onChange("company")} />}
        />
      </div>
      {fieldError(error)}
    </fieldset>
  );
}

const RADII = [25, 50, 100, 200];

/** Town, radius and the map: click the map to move the center; dots are open requests */
export function AreaPicker({ area, onChange, points, error }: { area: Area; onChange: (area: Area) => void; points: MapPoint[]; error?: string }) {
  const t = useT();
  const place = findPlace(area.city);
  const center = areaCenter(area);
  const covered = center ? points.filter((p) => covers(center, area.radiusKm, p)).length : 0;
  const radius = (radiusKm: number) => onChange({ ...area, radiusKm });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <CityInput
          name="city"
          label={t("Grad iz kojeg voziš")}
          placeholder={t("Počni kucati, npr. Istočno Sarajevo")}
          value={area.city}
          onValueChange={(city) => onChange({ ...area, city, picked: findPlace(city) ? false : area.picked })}
        />
        {fieldError(error)}
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <label htmlFor="radius" className={labelClass}>
            {t("Koliko daleko")}
          </label>
          <span className="text-lg font-semibold tabular-nums">{area.radiusKm} km</span>
        </div>
        <input id="radius" type="range" min={10} max={300} step={5} value={area.radiusKm} onChange={(e) => radius(Number(e.target.value))} className="w-full accent-signal" />
        <div className="flex flex-wrap gap-2">
          {RADII.map((km) => (
            <button key={km} type="button" aria-pressed={area.radiusKm === km} onClick={() => radius(km)} className={pillClass}>
              {km} km
            </button>
          ))}
          <button type="button" aria-pressed={area.radiusKm === 300} onClick={() => radius(300)} className={pillClass}>
            {t("Cijela BiH")}
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <AreaMap
          lat={center?.[0] ?? null}
          lng={center?.[1] ?? null}
          radiusKm={area.radiusKm}
          points={points}
          onPick={(lat, lng) => onChange({ ...area, lat, lng, picked: true })}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-navy-500">
          <span className="flex items-center gap-1.5">
            <MousePointerClick className="size-4 text-accent-ink" aria-hidden />
            {t(area.picked ? "Centar si izabrao na mapi." : "Klikni na mapu da pomjeriš centar.")}
            {area.picked && place && (
              <button
                type="button"
                onClick={() => onChange({ ...area, picked: false })}
                className="font-medium text-navy-700 underline decoration-navy-200 underline-offset-4 hover:text-navy-950"
              >
                {t("Vrati na {city}", { city: place.name })}
              </button>
            )}
          </span>
          {center && points.length > 0 && (
            <span>
              {t("U krugu je")} <strong className="font-semibold text-accent-ink">{covered}</strong> {t("od {n} otvorenih oglasa.", { n: points.length })}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}


export function ServicePicker({ value, onChange, error }: { value: string[]; onChange: (services: string[]) => void; error?: string }) {
  const t = useT();
  // Chilled goods go to whoever has a refrigerated vehicle, so it is not a choice here
  const offered = Object.entries(CATEGORIES).filter(([key]) => key !== "chilled");
  const all = offered.map(([key]) => key);
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <legend className="sr-only">{t("Šta voziš")}</legend>
        {offered.map(([key, label]) => (
          <Tile
            key={key}
            icon={CATEGORY_ICONS[key] ?? Package}
            label={t(label)}
            input={
              <input
                id={`service-${key}`}
                type="checkbox"
                className="sr-only"
                checked={value.includes(key)}
                onChange={(e) => onChange(e.target.checked ? [...value, key] : value.filter((s) => s !== key))}
              />
            }
          />
        ))}
      </fieldset>
      {fieldError(error)}
      <button
        type="button"
        onClick={() => onChange(value.length === all.length ? [] : all)}
        className="self-start text-sm font-medium text-navy-500 underline decoration-navy-200 underline-offset-4 hover:text-navy-950"
      >
        {t(value.length === all.length ? "Poništi sve" : "Označi sve")}
      </button>
    </div>
  );
}
