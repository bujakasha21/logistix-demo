"use client";

import dynamic from "next/dynamic";
import { useState, useTransition } from "react";
import { Alert, Button, Field, ProgressLine, inputClass, labelClass } from "@/components/ui";
import { CITIES } from "@/lib/cities";
import { CATEGORIES } from "@/lib/requests";
import { finishCarrierOnboarding } from "./actions";

const AreaMap = dynamic(() => import("@/components/onboarding/AreaMap").then((m) => m.AreaMap), {
  ssr: false,
  loading: () => <div className="h-64 rounded-lg bg-navy-50 sm:h-72" />,
});

const VEHICLES: Record<string, string> = {
  van: "Kombi",
  truck: "Kamion",
  tarp_truck: "Kamion s ceradom",
  semi: "Šleper",
  car_trailer: "Auto-prikolica",
  refrigerated: "Hladnjača",
};

const STEPS = ["Ko si", "Vozilo", "Područje", "Šta voziš"];

// Account and role are the first 40% of the line; these fields fill the rest
const START = 0.4;

type State = {
  type: "individual" | "company" | null;
  displayName: string;
  companyId: string;
  phone: string;
  vehicleType: string | null;
  payloadKg: string;
  hasLift: boolean;
  city: string;
  radiusKm: number;
  services: string[];
};

const chip =
  "cursor-pointer rounded-lg border border-transparent bg-navy-50 px-4 py-3 text-left font-medium text-navy-700 transition-colors hover:text-navy-950 has-[:checked]:border-accent-500 has-[:checked]:text-navy-950 has-[:focus-visible]:border-accent-500";

export function CarrierOnboarding({ initial, hasVehicle }: { initial: State; hasVehicle: boolean }) {
  const [form, setForm] = useState<State>(initial);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof State>(key: K, value: State[K]) => setForm((f) => ({ ...f, [key]: value }));

  const checks = [
    form.type !== null,
    form.displayName.trim().length >= 2,
    form.type !== "company" || form.companyId.trim().length > 0,
    form.phone.replace(/\D/g, "").length >= 6,
    form.vehicleType !== null,
    Number(form.payloadKg) > 0,
    form.city !== "",
    form.services.length > 0,
  ];
  const stepChecks = [checks.slice(0, 4), checks.slice(4, 6), checks.slice(6, 7), checks.slice(7)];
  const progress = START + (1 - START) * (checks.filter(Boolean).length / checks.length);
  const stepDone = stepChecks[step].every(Boolean);
  const city = CITIES.find((c) => c.name === form.city);

  const next = () => {
    if (step < STEPS.length - 1) return setStep(step + 1);
    setError("");
    startTransition(async () => {
      const result = await finishCarrierOnboarding(
        {
          type: form.type!,
          displayName: form.displayName,
          companyId: form.companyId,
          phone: form.phone,
          vehicleType: form.vehicleType!,
          payloadKg: Number(form.payloadKg),
          hasLift: form.hasLift,
          city: form.city,
          radiusKm: form.radiusKm,
          services: form.services,
        },
        hasVehicle,
      );
      if (result?.error) setError(result.error);
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (stepDone) next();
      }}
      className="flex flex-col gap-10"
    >
      <ProgressLine value={progress} />

      <div>
        <p className="text-sm font-medium text-navy-400">
          {step + 1}/{STEPS.length}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-navy-950 sm:text-4xl">{STEPS[step]}</h1>
      </div>

      {step === 0 && (
        <div className="flex flex-col gap-8">
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="sr-only">Vrsta prevoznika</legend>
            {(
              [
                ["individual", "Fizičko lice"],
                ["company", "Firma"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className={chip}>
                <input type="radio" name="type" className="sr-only" checked={form.type === value} onChange={() => set("type", value)} />
                {label}
              </label>
            ))}
          </fieldset>
          <Field
            id="display_name"
            label={form.type === "company" ? "Naziv firme" : "Ime koje vide korisnici"}
            value={form.displayName}
            onChange={(e) => set("displayName", e.target.value)}
            autoComplete={form.type === "company" ? "organization" : "name"}
          />
          {form.type === "company" && (
            <Field id="company_id" label="ID broj firme" inputMode="numeric" value={form.companyId} onChange={(e) => set("companyId", e.target.value)} />
          )}
          <Field
            id="phone"
            label="Telefon"
            type="tel"
            autoComplete="tel"
            placeholder="061 234 567"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </div>
      )}

      {step === 1 && (
        <div className="flex flex-col gap-8">
          <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <legend className="sr-only">Tip vozila</legend>
            {Object.entries(VEHICLES).map(([value, label]) => (
              <label key={value} className={chip}>
                <input
                  type="radio"
                  name="vehicle"
                  className="sr-only"
                  disabled={hasVehicle}
                  checked={form.vehicleType === value}
                  onChange={() => set("vehicleType", value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-col gap-1">
            <label htmlFor="payload" className={labelClass}>
              Nosivost
            </label>
            <div className="relative">
              <input
                id="payload"
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="1500"
                disabled={hasVehicle}
                value={form.payloadKg}
                onChange={(e) => set("payloadKg", e.target.value)}
                className={`${inputClass} pr-10`}
              />
              <span className="pointer-events-none absolute right-0 bottom-3 text-navy-400">kg</span>
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-3 text-navy-700">
            <input
              type="checkbox"
              disabled={hasVehicle}
              checked={form.hasLift}
              onChange={(e) => set("hasLift", e.target.checked)}
              className="size-5 accent-accent-500"
            />
            Ima hidrauličnu rampu
          </label>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-1">
            <label htmlFor="city" className={labelClass}>
              Grad iz kojeg voziš
            </label>
            <select id="city" value={form.city} onChange={(e) => set("city", e.target.value)} className={`${inputClass} appearance-none`}>
              <option value="" disabled>
                Izaberi grad
              </option>
              {CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <label htmlFor="radius" className={labelClass}>
                Koliko daleko
              </label>
              <span className="text-lg font-semibold text-navy-950">{form.radiusKm} km</span>
            </div>
            <input
              id="radius"
              type="range"
              min={10}
              max={300}
              step={10}
              value={form.radiusKm}
              onChange={(e) => set("radiusKm", Number(e.target.value))}
              className="w-full accent-accent-500"
            />
          </div>
          {city && <AreaMap lat={city.lat} lng={city.lng} radiusKm={form.radiusKm} />}
        </div>
      )}

      {step === 3 && (
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="sr-only">Šta voziš</legend>
          {Object.entries(CATEGORIES).map(([value, label]) => (
            <label key={value} className={chip}>
              <input
                type="checkbox"
                className="sr-only"
                checked={form.services.includes(value)}
                onChange={(e) =>
                  set("services", e.target.checked ? [...form.services, value] : form.services.filter((s) => s !== value))
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}

      {error && <Alert>{error}</Alert>}

      <div className="flex items-center gap-6">
        <Button type="submit" disabled={!stepDone} loading={pending} className="h-12 px-8">
          {step < STEPS.length - 1 ? "Dalje" : "Završi"}
        </Button>
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className="text-sm font-medium text-navy-500 hover:text-navy-950">
            Nazad
          </button>
        )}
      </div>
    </form>
  );
}
