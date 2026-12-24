"use client";

import { useActionState, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "#i18n";
import { CityInput } from "@/components/form/CityInput";
import { DateRangeInput } from "@/components/form/DateRangeInput";
import { Alert, Button } from "@/components/ui";
import { addTrip, deleteTrip, type TripState } from "./actions";

export function TripForm({ today, from, to }: { today: string; from: string; to: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<TripState, FormData>(addTrip, {});
  return (
    <form action={action} className="card flex flex-col gap-6 p-5 sm:p-6" aria-labelledby="nova-voznja">
      <div className="flex flex-col gap-1">
        <h2 id="nova-voznja" className="text-lg font-semibold text-navy-950">
          {t("Voziš negdje prazan?")}
        </h2>
        <p className="text-sm text-navy-500">{t("Upiši put i dan. Pokazaćemo ti zahtjeve koji su usput, i javiti kad se pojavi novi.")}</p>
      </div>
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <CityInput name="from_city" label={t("Odakle")} placeholder={t("Sarajevo")} defaultValue={from} />
        <CityInput name="to_city" label={t("Dokle")} placeholder={t("Tuzla")} defaultValue={to} />
        <DateRangeInput label={t("Kada voziš")} min={today} />
      </div>
      <Button type="submit" loading={pending} className="self-start">
        {t("Najavi vožnju")}
      </Button>
    </form>
  );
}

export function DeleteTrip({ id, route }: { id: number; route: string }) {
  const t = useT();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="flex shrink-0 items-center gap-3">
      {error && (
        <p role="alert" className="text-sm text-hot-ink">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => start(async () => setError((await deleteTrip(id)).error))}
        aria-label={t("Obriši vožnju {route}", { route })}
        title={t("Obriši vožnju")}
        className="grid size-11 place-items-center text-navy-400 transition-colors hover:text-icon-hover disabled:opacity-50"
      >
        <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
