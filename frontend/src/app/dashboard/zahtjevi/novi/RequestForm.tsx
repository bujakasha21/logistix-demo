"use client";

import { useActionState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { CATEGORIES } from "@/lib/requests";
import { createRequest, type FormState } from "./actions";

export function RequestForm({ today, pickup, dropoff }: { today: string; pickup: string; dropoff: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createRequest, {});

  return (
    <form action={action} className="flex flex-col gap-6 rounded-lg bg-white p-5 sm:p-8">
      {state.error && <Alert>{state.error}</Alert>}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-sm font-medium text-navy-900">Šta prevozimo?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(CATEGORIES).map(([value, label], i) => (
            <label
              key={value}
              className="cursor-pointer rounded-lg border border-transparent bg-navy-100/70 px-3 py-3 text-center text-sm font-medium text-navy-700 hover:bg-navy-100 has-[:checked]:border-accent-500 has-[:checked]:bg-white has-[:checked]:text-navy-950 has-[:focus-visible]:border-accent-500"
            >
              <input type="radio" name="category" value={value} defaultChecked={i === 0} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="cargo" className="text-sm font-medium text-navy-900">
          Opis tereta
        </label>
        <textarea
          id="cargo"
          name="cargo"
          required
          minLength={2}
          rows={3}
          placeholder="npr. dvosoban stan, 3. sprat bez lifta; kauč, ormar, 10 kutija"
          className="rounded-lg border border-transparent bg-navy-100/70 px-4 py-3 text-base placeholder:text-navy-400 focus:border-accent-500/60 focus:bg-white"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="pickup_city" name="pickup_city" label="Odakle (grad)" required minLength={2} placeholder="npr. Tuzla" defaultValue={pickup} />
        <Field id="dropoff_city" name="dropoff_city" label="Dokle (grad)" required minLength={2} placeholder="npr. Sarajevo" defaultValue={dropoff} />
      </div>

      <Field id="transport_date" name="transport_date" type="date" label="Datum prevoza" required min={today} />

      <Button type="submit" loading={pending} className="h-12 sm:self-start">
        Objavi zahtjev
      </Button>
    </form>
  );
}
