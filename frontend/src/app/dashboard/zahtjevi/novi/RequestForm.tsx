"use client";

import { useActionState } from "react";
import { CityInput } from "@/components/form/CityInput";
import { DateRangeInput } from "@/components/form/DateRangeInput";
import { RequestDetails } from "@/components/form/RequestDetails";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { CATEGORIES, type TransportRequest } from "@/lib/requests";
import { createRequest, updateRequest, type FormState } from "./actions";

/** New request, or (with `request`) changing one that has no offers yet */
export function RequestForm({ today, pickup = "", dropoff = "", request }: { today: string; pickup?: string; dropoff?: string; request?: TransportRequest }) {
  const [state, action, pending] = useActionState<FormState, FormData>(request ? updateRequest.bind(null, request.id) : createRequest, {});

  return (
    <form action={action} className="card flex max-w-3xl flex-col gap-10 p-5 sm:p-8">
      {state.error && <Alert>{state.error}</Alert>}

      <fieldset className="flex flex-col gap-3">
        <legend className={`mb-3 ${labelClass}`}>Šta prevozimo</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(CATEGORIES).map(([value, label], i) => (
            <label
              key={value}
              className="cursor-pointer rounded-lg border border-transparent bg-navy-50 px-3 py-3 text-sm font-medium text-navy-700 hover:text-navy-950 has-[:checked]:border-accent-500 has-[:checked]:text-navy-950 has-[:focus-visible]:border-accent-500"
            >
              <input type="radio" name="category" value={value} defaultChecked={request ? value === request.category : i === 0} className="sr-only" />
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
          placeholder="npr. ugaona garnitura, ormar i 10 kutija"
          defaultValue={request?.cargo}
          className={`${inputClass} resize-none`}
        />
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        <CityInput name="pickup_city" label="Odakle" placeholder="Tuzla" defaultValue={request?.pickup_city ?? pickup} />
        <CityInput name="dropoff_city" label="Dokle" placeholder="Sarajevo" defaultValue={request?.dropoff_city ?? dropoff} />
      </div>

      <DateRangeInput
        label="Koji dani ti odgovaraju?"
        hint="Izaberi period od – do. Sa prevoznikom se u razgovoru dogovoriš za tačan dan iz tog perioda."
        min={today}
        defaultValue={request && { from: request.transport_date, to: request.transport_date_to }}
      />

      <RequestDetails request={request} />

      <Button type="submit" loading={pending} className="h-12 sm:self-start">
        {request ? "Sačuvaj izmjene" : "Objavi zahtjev"}
      </Button>
    </form>
  );
}
