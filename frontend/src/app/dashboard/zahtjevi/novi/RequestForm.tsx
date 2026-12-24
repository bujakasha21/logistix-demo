"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { useT } from "#i18n";
import { CityInput } from "@/components/form/CityInput";
import { DateRangeInput } from "@/components/form/DateRangeInput";
import { RequestDetails } from "@/components/form/RequestDetails";
import { UrgentBolt } from "@/components/offers/parts";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { AUCTION_HOURS, CATEGORIES, type TransportRequest } from "@/lib/requests";
import { Gavel } from "lucide-react";
import { createRequest, updateRequest, type FormState } from "./actions";

/** New request, or (with `request`) changing one that has no offers yet */
export function RequestForm({
  today,
  pickup = "",
  dropoff = "",
  request,
  target,
}: {
  today: string;
  pickup?: string;
  dropoff?: string;
  request?: TransportRequest;
  /** Private request for one carrier, opened from their profile */
  target?: { id: string; name: string };
}) {
  const t = useT();
  const [state, action, pending] = useActionState<FormState, FormData>(request ? updateRequest.bind(null, request.id) : createRequest, {});

  return (
    <form action={action} className="card flex max-w-3xl flex-col gap-10 p-5 sm:p-8">
      {state.error && <Alert>{state.error}</Alert>}
      {target && (
        <div className="rounded-xl flex items-start gap-3 border border-hot bg-hot-50 p-4">
          <input type="hidden" name="target_carrier_id" value={target.id} />
          <Lock className="mt-0.5 size-5 shrink-0 text-hot-ink" aria-hidden />
          <p className="text-sm text-navy-700">
            <span className="font-semibold text-navy-950">{t("Privatni zahtjev za {name}.", { name: target.name })}</span> {t("Vidi ga samo ovaj prevoznik.")}{" "}
            <Link href="/dashboard/zahtjevi/novi" className="font-medium text-hot-ink underline underline-offset-4">
              {t("Objavi za sve prevoznike")}
            </Link>
          </p>
        </div>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className={`mb-3 ${labelClass}`}>{t("Šta prevozimo##obrazac")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(CATEGORIES).map(([value, label], i) => (
            <label
              key={value}
              className="cursor-pointer rounded-lg border border-transparent bg-navy-50 px-3 py-3 text-sm font-medium text-navy-700 hover:text-navy-950 has-[:checked]:border-accent-500 has-[:checked]:text-navy-950 has-[:focus-visible]:border-accent-500"
            >
              <input type="radio" name="category" value={value} defaultChecked={request ? value === request.category : i === 0} className="sr-only" />
              {t(label)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="cargo" className={labelClass}>
          {t("Opis tereta")}
        </label>
        <textarea
          id="cargo"
          name="cargo"
          required
          minLength={2}
          rows={2}
          placeholder={t("npr. ugaona garnitura, ormar i 10 kutija")}
          defaultValue={request?.cargo}
          className={`${inputClass} resize-none`}
        />
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        <CityInput name="pickup_city" label={t("Odakle")} placeholder={t("Tuzla")} defaultValue={request?.pickup_city ?? pickup} />
        <CityInput name="dropoff_city" label={t("Dokle")} placeholder={t("Sarajevo")} defaultValue={request?.dropoff_city ?? dropoff} />
      </div>

      <DateRangeInput
        label={t("Koji dani ti odgovaraju?")}
        hint={t("Izaberi period od – do. Sa prevoznikom se u razgovoru dogovoriš za tačan dan iz tog perioda.")}
        min={today}
        defaultValue={request && { from: request.transport_date, to: request.transport_date_to }}
      />

      <label className="flex cursor-pointer items-start gap-3 text-navy-800">
        <input type="checkbox" name="urgent" defaultChecked={request?.urgent} className="mt-1 size-4 accent-urgent" />
        <span>
          <span className="flex items-center gap-1.5 font-medium">
            {t("Hitno je")}
            <UrgentBolt className="size-4 text-urgent" />
          </span>
          <span className="block text-sm text-navy-500">{t("Prevoznici vide tvoj zahtjev prvi na listi, označen kao hitan.")}</span>
        </span>
      </label>

      {!target && <AuctionChoice request={request} />}

      <RequestDetails request={request} />

      <Button type="submit" loading={pending} className="h-12 sm:self-start">
        {request ? t("Sačuvaj izmjene") : target ? t("Pošalji zahtjev: {name}", { name: target.name }) : t("Objavi zahtjev")}
      </Button>
    </form>
  );
}

/** Auction: carriers see the lowest price and go under it until the chosen time */
function AuctionChoice({ request }: { request?: TransportRequest }) {
  const t = useT();
  const hours = request?.auction_ends_at ? Math.min(72, Math.max(24, Math.round((new Date(request.auction_ends_at).getTime() - new Date(request.created_at).getTime()) / 3_600_000 / 24) * 24)) : 48;
  return (
    <div className="group flex flex-col gap-4">
      <label className="flex cursor-pointer items-start gap-3 text-navy-800">
        <input type="checkbox" name="auction" defaultChecked={Boolean(request?.auction_ends_at)} className="mt-1 size-4 accent-accent-500" />
        <span>
          <span className="flex items-center gap-1.5 font-medium">
            {t("Licitacija")}
            <Gavel className="size-4 text-accent-ink" aria-hidden />
          </span>
          <span className="block text-sm text-navy-500">
            {t("Prevoznici vide najnižu ponudu (bez imena) i mogu spustiti svoju cijenu dok licitacija traje. Ako upišeš budžet, on je početna cijena: ponude moraju biti ispod njega. Na kraju ti biraš ponudu.")}
          </span>
        </span>
      </label>
      <fieldset className="hidden flex-col gap-2 pl-7 group-has-[input[name=auction]:checked]:flex">
        <legend className={`${labelClass} mb-2`}>{t("Koliko traje")}</legend>
        <div className="flex flex-wrap gap-2">
          {AUCTION_HOURS.map((h) => (
            <label key={h} className="cursor-pointer rounded-full border border-navy-200 px-4 py-2 text-sm font-medium text-navy-700 hover:border-navy-400 has-[:checked]:border-accent-500 has-[:checked]:bg-accent-500 has-[:checked]:text-white">
              <input type="radio" name="auction_hours" value={h} defaultChecked={h === hours} className="sr-only" />
              {h === 72 ? t("3 dana") : t("{n} sata", { n: h })}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
