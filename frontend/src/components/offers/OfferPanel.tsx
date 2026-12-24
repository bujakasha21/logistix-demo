"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CircleCheck, Clock, MessagesSquare, Navigation, XCircle } from "lucide-react";
import { lowerOffer, sendOffer, withdrawOffer } from "@/app/dashboard/offer-actions";
import { AuctionInfo, useAuctionLeft } from "./Auction";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Alert, Button, ButtonLink, inputClass, labelClass } from "@/components/ui";
import type { Vehicle } from "@/lib/carrier";
import { dayTime } from "@/lib/format";
import { deliveredAt, formatKm, parsePrice, type Offer } from "@/lib/offers";
import { formatDate } from "@/lib/requests";
import { ContactCard, VehicleLine } from "./parts";

const box = "card flex flex-col gap-5 p-5 sm:p-6";

/**
 * The carrier's side of a request: send one price, then wait for the answer (or withdraw it),
 * and see the customer's contact once it is accepted.
 */
export function OfferPanel({
  requestId,
  open,
  offer,
  vehicles,
  customerName,
  auction,
}: {
  requestId: number;
  /** Set when the request is an auction */
  auction?: { endsAt: string; lowest: number | null; start: number | null } | null;
  /** The request still takes offers */
  open: boolean;
  offer: Offer | null;
  vehicles: Vehicle[];
  customerName: string;
}) {
  const [price, setPrice] = useState("");
  const [vehicleId, setVehicleId] = useState<number | null>(vehicles[0]?.id ?? null);
  const [message, setMessage] = useState("");
  const [priceError, setPriceError] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [lower, setLower] = useState("");
  const left = useAuctionLeft(auction?.endsAt ?? null);

  if (offer?.status === "accepted") {
    const delivered = deliveredAt(offer);
    return (
      <div className={box}>
        <p className="flex items-center gap-2 text-lg font-semibold text-navy-950">
          <CircleCheck className="size-5 text-accent-ink" aria-hidden />
          Posao je tvoj
        </p>
        <p className="text-navy-600">
          Dogovoreno sa {customerName}: <strong className="text-navy-950">{formatKm(offer.price_km)}</strong>
          {offer.agreed_date && (
            <>
              , <strong className="text-navy-950">{formatDate(offer.agreed_date)}</strong>
            </>
          )}
        </p>
        {offer.contact && <ContactCard title="Kontakt korisnika" contact={offer.contact} />}
        {delivered ? (
          <p className="flex items-center gap-2 text-sm font-medium text-navy-800">
            <CircleCheck className="size-5 text-accent-ink" aria-hidden />
            Roba je istovarena, {dayTime(delivered)}
          </p>
        ) : (
          <Link href="/dashboard/ture?prikaz=pracenje" className="flex items-center gap-2 self-start text-sm font-medium text-navy-700 underline decoration-navy-200 underline-offset-4 hover:text-navy-950">
            <Navigation className="size-4 text-accent-ink" aria-hidden />
            Praćenje ture: označi korake
          </Link>
        )}
        <ButtonLink href={`/dashboard/poruke/${offer.id}`} variant="quiet" className="self-start">
          <MessagesSquare className="size-4" aria-hidden />
          Razgovor
        </ButtonLink>
      </div>
    );
  }

  if (offer?.status === "rejected") {
    return (
      <div className={box}>
        <p className="flex items-center gap-2 text-lg font-semibold text-navy-950">
          <XCircle className="size-5 text-navy-400" aria-hidden />
          Korisnik je izabrao drugu ponudu
        </p>
        <p className="text-navy-600">Tvoja ponuda je bila {formatKm(offer.price_km)}. Pogledaj druge ture u svom krugu.</p>
        <Link href="/dashboard/ture" className="self-start text-sm font-medium text-navy-700 underline decoration-navy-200 underline-offset-4 hover:text-navy-950">
          Nazad na ture
        </Link>
      </div>
    );
  }

  const withdraw = () =>
    start(async () => {
      const result = await withdrawOffer(offer!.id);
      setError(result.error ?? "");
    });

  const goLower = () => {
    const value = parsePrice(lower);
    if (!value || value >= offer!.price_km) {
      setError(`Upiši cijenu nižu od ${formatKm(offer!.price_km)}.`);
      return;
    }
    start(async () => {
      const result = await lowerOffer(offer!.id, value);
      setError(result.error ?? "");
      if (!result.error) setLower("");
    });
  };

  if (offer?.status === "pending") {
    return (
      <div className={box}>
        {auction && <AuctionInfo endsAt={auction.endsAt} lowest={auction.lowest} start={auction.start} mine={offer.price_km} />}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={labelClass}>Tvoja ponuda</p>
            <p className="mt-1 text-3xl font-semibold text-navy-950 tabular-nums">{formatKm(offer.price_km)}</p>
          </div>
          <span className="flex items-center gap-1.5 text-sm font-medium text-navy-500">
            <Clock className="size-4 text-accent-ink" aria-hidden />
            Čeka odgovor
          </span>
        </div>
        {offer.vehicle && <VehicleLine vehicle={offer.vehicle} />}
        {auction && left && open && (
          <div className="flex items-end gap-3">
            <div className="flex flex-1 flex-col gap-1">
              <label htmlFor="lower-price" className={labelClass}>
                Nova, niža cijena
              </label>
              <div className="relative">
                <input id="lower-price" inputMode="numeric" placeholder={String(Math.max(1, (auction.lowest ?? offer.price_km) - 10))} value={lower} onChange={(e) => setLower(e.target.value)} className={`${inputClass} pr-10`} />
                <span className="pointer-events-none absolute right-0 bottom-3 text-sm font-medium text-navy-400">KM</span>
              </div>
            </div>
            <Button type="button" variant="quiet" loading={pending} onClick={goLower}>
              Spusti cijenu
            </Button>
          </div>
        )}
        {offer.message && <p className="border-l-2 border-navy-100 pl-3 text-sm whitespace-pre-line text-navy-700">{offer.message}</p>}
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap items-center gap-5">
          <ButtonLink href={`/dashboard/poruke/${offer.id}`}>
            <MessagesSquare className="size-4" aria-hidden />
            Razgovor i dogovor
          </ButtonLink>
          <ConfirmButton label="Povuci ponudu" question="Za ovaj zahtjev nećeš moći poslati novu ponudu." confirm="Da, povuci" busy={pending} onConfirm={withdraw} />
        </div>
      </div>
    );
  }

  if (offer?.status === "withdrawn") {
    return (
      <div className={box}>
        <p className="font-semibold text-navy-950">Povukao/la si ponudu za ovaj zahtjev.</p>
        <p className="text-navy-600">Na jedan zahtjev se šalje samo jedna ponuda.</p>
      </div>
    );
  }

  if (!open || (auction && !left)) {
    return (
      <div className={box}>
        <p className="font-semibold text-navy-950">{open ? "Licitacija je završena." : "Ovaj zahtjev više ne prima ponude."}</p>
      </div>
    );
  }

  const submit = () => {
    const value = parsePrice(price);
    if (!value) {
      setPriceError("Upiši cijenu u KM, cijeli broj, npr. 250.");
      document.getElementById("offer-price")?.focus();
      return;
    }
    start(async () => {
      const result = await sendOffer(requestId, { price_km: value, vehicle_id: vehicleId, message });
      setError(result.error ?? "");
    });
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={box}
    >
      {auction && <AuctionInfo endsAt={auction.endsAt} lowest={auction.lowest} start={auction.start} />}
      <div>
        <h2 className="text-xl font-semibold text-navy-950">Pošalji ponudu</h2>
        <p className="mt-1 text-sm text-navy-500">Cijena za cijeli prevoz. {auction ? "Dok licitacija traje, cijenu možeš samo spuštati." : "Ponuda se šalje jednom."} Poslije razgovarate sa {customerName}, a kad oboje potvrdite cijenu i datum, vidite kontakte jedno drugog.</p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="offer-price" className={labelClass}>
          Cijena
        </label>
        <div className="relative">
          <input
            id="offer-price"
            inputMode="numeric"
            placeholder="250"
            value={price}
            aria-invalid={Boolean(priceError)}
            onChange={(e) => {
              setPrice(e.target.value);
              setPriceError("");
            }}
            className={`${inputClass} pr-10 text-2xl font-semibold`}
          />
          <span className="pointer-events-none absolute right-0 bottom-3 text-sm font-medium text-navy-400">KM</span>
        </div>
        {priceError && <p className="text-sm text-hot-ink">{priceError}</p>}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={`${labelClass} mb-2`}>Vozilo</legend>
        {vehicles.length ? (
          vehicles.map((v) => (
            <label key={v.id} className="rounded-xl flex cursor-pointer items-center gap-3 border border-navy-100 p-2.5 pr-4 hover:border-navy-300 has-[:checked]:border-accent-500">
              <input type="radio" name="vehicle" className="sr-only" checked={vehicleId === v.id} onChange={() => setVehicleId(v.id)} />
              <VehicleLine vehicle={v} />
            </label>
          ))
        ) : (
          <p className="text-sm text-navy-500">
            Nemaš dodato vozilo.{" "}
            <Link href="/dashboard/vozila" className="font-medium text-navy-800 underline underline-offset-4">
              Dodaj vozilo
            </Link>
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="offer-message" className={labelClass}>
          Poruka <span className="font-normal text-navy-400">(nije obavezno)</span>
        </label>
        <textarea
          id="offer-message"
          rows={3}
          maxLength={1000}
          placeholder="Kada možeš doći, da li je uključen utovar i nošenje…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={`${inputClass} resize-none text-base`}
        />
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="flex flex-wrap items-center gap-5">
        <Button type="submit" loading={pending} className="h-12 px-7">
          Pošalji ponudu
        </Button>
      </div>
    </form>
  );
}
