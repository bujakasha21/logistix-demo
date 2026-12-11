"use client";

import { useActionState } from "react";
import { Alert, Button, Field, inputClass, labelClass } from "@/components/ui";
import { CATEGORIES } from "@/lib/requests";
import { createRequest, type FormState } from "./actions";

export function RequestForm({ today, pickup, dropoff }: { today: string; pickup: string; dropoff: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createRequest, {});

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-8 rounded-lg bg-white p-5 sm:p-8">
      {state.error && <Alert>{state.error}</Alert>}

      <fieldset className="flex flex-col gap-3">
        <legend className={`mb-3 ${labelClass}`}>Šta prevozimo</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(CATEGORIES).map(([value, label], i) => (
            <label
              key={value}
              className="cursor-pointer rounded-lg border border-transparent bg-navy-50 px-3 py-3 text-sm font-medium text-navy-700 hover:text-navy-950 has-[:checked]:border-accent-500 has-[:checked]:text-navy-950 has-[:focus-visible]:border-accent-500"
            >
              <input type="radio" name="category" value={value} defaultChecked={i === 0} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="cargo" className={labelClass}>
          Opis tereta
        </label>
        <textarea
          id="cargo"
          name="cargo"
          required
          minLength={2}
          rows={2}
          placeholder="dvosoban stan, 3. sprat bez lifta"
          className={`${inputClass} resize-none`}
        />
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        <Field id="pickup_city" name="pickup_city" label="Odakle" required minLength={2} placeholder="Tuzla" defaultValue={pickup} />
        <Field id="dropoff_city" name="dropoff_city" label="Dokle" required minLength={2} placeholder="Sarajevo" defaultValue={dropoff} />
      </div>

      <Field id="transport_date" name="transport_date" type="date" label="Datum prevoza" required min={today} />

      <Button type="submit" loading={pending} className="h-12 sm:self-start">
        Objavi zahtjev
      </Button>
    </form>
  );
}
