"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BadgeCheck, CalendarCheck, MapPin, MessagesSquare, Star } from "lucide-react";
import { useT } from "#i18n";
import { rejectOffer } from "@/app/dashboard/offer-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Avatar } from "@/components/dashboard/Avatar";
import { Alert, ButtonLink } from "@/components/ui";
import type { Offer } from "@/lib/offers";
import { formatRating } from "@/lib/reviews";
import { ContactCard, OfferBadge, VehicleLine } from "./parts";

/** One carrier's offer as the customer sees it: talk and agree in the conversation, or reject it here. */
export function OfferCard({ offer, canDecide }: { offer: Offer; canDecide: boolean }) {
  const t = useT();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const c = offer.carrier;

  const reject = () =>
    start(async () => {
      const result = await rejectOffer(offer.id);
      setError(result.error ?? "");
    });

  return (
    <article
      className={`flex flex-col gap-5 rounded-2xl border bg-card shadow-card p-5 sm:p-6 ${offer.status === "accepted" ? "border-accent-300" : "border-navy-100"} ${offer.status === "rejected" ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-4">
        <Avatar name={c.display_name} image={c.avatar_url} size={48} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold text-navy-950">
            <Link href={`/dashboard/prevoznik/${encodeURIComponent(c.user_id)}`} className="truncate hover:underline">
              {c.display_name}
            </Link>
            {c.company_verified && <BadgeCheck className="size-4 shrink-0 text-accent-ink" aria-label={t("Potvrđena firma")} />}
          </p>
          <p className="flex items-center gap-1 text-sm text-navy-500">
            {t(c.type === "company" ? "Firma" : "Fizičko lice")}
            {c.base_city && (
              <>
                <MapPin className="ml-2 size-3.5 text-navy-300" aria-hidden />
                {c.base_city}
              </>
            )}
            {c.rating_average !== null && (
              <span className="ml-2 flex items-center gap-1 font-medium text-navy-700" title={t("{n} ocjena", { n: c.rating_count })}>
                <Star className="size-3.5 fill-accent-500 text-accent-500" aria-hidden />
                {formatRating(t, c.rating_average)}
                <span className="font-normal text-navy-400">({c.rating_count})</span>
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <p className="text-2xl font-semibold text-navy-950 tabular-nums">{t.km(offer.price_km)}</p>
          {offer.status !== "pending" && <OfferBadge status={offer.status} />}
        </div>
      </div>

      {offer.vehicle && <VehicleLine vehicle={offer.vehicle} />}
      {offer.message && <p className="border-l-2 border-navy-100 pl-3 text-sm whitespace-pre-line text-navy-700">{offer.message}</p>}
      {offer.agreed_date && (
        <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
          <CalendarCheck className="size-4" aria-hidden />
          {t("Dogovoreno za {date}", { date: t.date(offer.agreed_date) })}
        </p>
      )}
      {offer.contact && <ContactCard title={t("Kontakt prevoznika")} contact={offer.contact} />}
      {error && <Alert>{error}</Alert>}

      {(offer.status === "accepted" || (offer.status === "pending" && canDecide)) && (
        <div className="flex flex-wrap items-center gap-5 border-t border-navy-100 pt-5">
          <ButtonLink href={`/dashboard/poruke/${offer.id}`} variant={offer.status === "pending" ? "primary" : "quiet"}>
            <MessagesSquare className="size-4" aria-hidden />
            {t(offer.status === "pending" ? "Razgovor i dogovor" : "Razgovor")}
          </ButtonLink>
          {offer.status === "pending" && (
            <ConfirmButton label={t("Odbij ponudu")} question={t("Prevoznik više neće moći poslati ponudu.")} confirm={t("Da, odbij")} busy={pending} onConfirm={reject} />
          )}
        </div>
      )}
    </article>
  );
}
