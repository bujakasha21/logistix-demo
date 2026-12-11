"use client";

import { useActionState } from "react";
import { CityInput } from "@/components/form/CityInput";
import { DateRangeInput } from "@/components/form/DateRangeInput";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { CATEGORIES } from "@/lib/requests";
import { createRequest, type FormState } from "./actions";

export function RequestForm({ today, pickup, dropoff }: { today: string; pickup: string; dropoff: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createRequest, {});

  return (
    <form action={action} className="flex max-w-3xl flex-col gap-10">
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
        <CityInput name="pickup_city" label="Odakle" placeholder="Tuzla" defaultValue={pickup} />
        <CityInput name="dropoff_city" label="Dokle" placeholder="Sarajevo" defaultValue={dropoff} />
      </div>

      <DateRangeInput label="Kad treba" min={today} />

      <Button type="submit" loading={pending} className="h-12 sm:self-start">
        Objavi zahtjev
      </Button>
    </form>
  );
}
