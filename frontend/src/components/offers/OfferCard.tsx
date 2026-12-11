"use client";

import { useState, useTransition } from "react";
import { BadgeCheck, MapPin } from "lucide-react";
import { acceptOffer, rejectOffer } from "@/app/dashboard/offer-actions";
import { Avatar } from "@/components/dashboard/Avatar";
import { Alert, Button } from "@/components/ui";
import { formatKm, type Offer } from "@/lib/offers";
import { ContactCard, OfferBadge, VehicleLine } from "./parts";

/** One carrier's offer as the customer sees it: accept (with a confirm step) or reject. */
export function OfferCard({ offer, canDecide }: { offer: Offer; canDecide: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const c = offer.carrier;

  const act = (action: typeof acceptOffer) =>
    start(async () => {
      const result = await action(offer.id);
      setError(result.error ?? "");
      setConfirming(false);
    });

  return (
    <article
      className={`flex flex-col gap-5 border p-5 sm:p-6 ${offer.status === "accepted" ? "border-emerald-300" : "border-navy-100"} ${offer.status === "rejected" ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-4">
        <Avatar name={c.display_name} image={c.avatar_url} size={48} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold text-navy-950">
            <span className="truncate">{c.display_name}</span>
            {c.company_verified && <BadgeCheck className="size-4 shrink-0 text-accent-ink" aria-label="Potvrđena firma" />}
          </p>
          <p className="flex items-center gap-1 text-sm text-navy-500">
            {c.type === "company" ? "Firma" : "Fizičko lice"}
            {c.base_city && (
              <>
                <MapPin className="ml-2 size-3.5 text-navy-300" aria-hidden />
                {c.base_city}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <p className="text-2xl font-semibold text-navy-950 tabular-nums">{formatKm(offer.price_km)}</p>
          {offer.status !== "pending" && <OfferBadge status={offer.status} />}
        </div>
      </div>

      {offer.vehicle && <VehicleLine vehicle={offer.vehicle} />}
      {offer.message && <p className="border-l-2 border-navy-100 pl-3 text-sm whitespace-pre-line text-navy-700">{offer.message}</p>}
      {offer.contact && <ContactCard title="Kontakt prevoznika" contact={offer.contact} />}
      {error && <Alert>{error}</Alert>}

      {offer.status === "pending" && canDecide && (
        <div className="flex flex-col gap-3 border-t border-navy-100 pt-5">
          {confirming ? (
            <>
              <p className="text-sm text-navy-700">
                Prihvatiti ponudu od <strong>{formatKm(offer.price_km)}</strong>? Ostale ponude se odbijaju, a ti i {c.display_name} dobijate kontakt jedno drugog.
              </p>
              <div className="flex flex-wrap items-center gap-5">
                <Button type="button" onClick={() => act(acceptOffer)} loading={pending}>
                  Da, prihvati
                </Button>
                <button type="button" onClick={() => setConfirming(false)} className="text-sm font-medium text-navy-500 hover:text-navy-950">
                  Odustani
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-5">
              <Button type="button" onClick={() => setConfirming(true)} disabled={pending}>
                Prihvati ponudu
              </Button>
              <button type="button" onClick={() => act(rejectOffer)} disabled={pending} className="text-sm font-medium text-navy-500 hover:text-red-600 disabled:opacity-50">
                Odbij
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
