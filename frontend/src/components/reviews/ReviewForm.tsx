"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { submitReview } from "@/app/dashboard/ocjene/actions";
import { Route } from "@/components/offers/parts";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { formatKm, type Offer } from "@/lib/offers";
import { formatDate } from "@/lib/requests";

const LABELS = ["", "Loše", "Slabo", "Dobro", "Vrlo dobro", "Odlično"];

/** "Did the job happen?" then stars and a comment about the other side */
export function ReviewForm({ offer, otherName, aboutCarrier }: { offer: Offer; otherName: string; aboutCarrier: boolean }) {
  const [happened, setHappened] = useState<boolean | null>(null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const shown = hover || rating;

  const send = () => {
    if (happened && !rating) return setError("Izaberi ocjenu od 1 do 5 zvjezdica.");
    start(async () => {
      const result = await submitReview(offer.id, { happened: Boolean(happened), rating: happened ? rating : null, comment: comment.trim() || null });
      setError(result.error ?? "");
    });
  };

  return (
    <article className="flex flex-col gap-5 border border-accent-500 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Route request={offer.request} className="text-lg font-semibold text-navy-950" />
          <p className="text-sm text-navy-500">
            {offer.agreed_date && formatDate(offer.agreed_date)}, {formatKm(offer.price_km)}, {aboutCarrier ? "prevoznik" : "korisnik"} {otherName}
          </p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-semibold text-navy-950">Da li je prevoz obavljen?</legend>
        <div className="flex gap-2">
          {[
            [true, "Da, obavljen je"],
            [false, "Nije"],
          ].map(([value, label]) => (
            <label
              key={String(value)}
              className="cursor-pointer border border-navy-100 px-4 py-2.5 text-sm font-medium text-navy-700 hover:border-navy-300 has-[:checked]:border-accent-500 has-[:checked]:text-navy-950 has-[:focus-visible]:outline-2"
            >
              <input type="radio" name={`happened-${offer.id}`} className="sr-only" checked={happened === value} onChange={() => setHappened(value as boolean)} />
              {label as string}
            </label>
          ))}
        </div>
      </fieldset>

      {happened && (
        <fieldset className="flex flex-col gap-2">
          <legend className={`mb-2 ${labelClass}`}>Kako ocjenjuješ {aboutCarrier ? "prevoznika" : "korisnika"}?</legend>
          <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer p-1 has-[:focus-visible]:outline-2" onMouseEnter={() => setHover(n)}>
                <input type="radio" name={`rating-${offer.id}`} value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${n} od 5, ${LABELS[n]}`} />
                <Star className={`size-8 ${n <= shown ? "fill-accent-500 text-accent-500" : "text-navy-200"}`} strokeWidth={1.5} aria-hidden />
              </label>
            ))}
            <span className="ml-3 text-sm font-medium text-navy-600">{LABELS[shown]}</span>
          </div>
        </fieldset>
      )}

      {happened !== null && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`comment-${offer.id}`} className={labelClass}>
            {happened ? "Komentar" : "Šta se desilo?"} <span className="font-normal text-navy-400">(nije obavezno)</span>
          </label>
          <textarea
            id={`comment-${offer.id}`}
            rows={2}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={happened ? "Tačnost, pažnja prema stvarima, komunikacija…" : "Npr. prevoznik nije došao"}
            className={`${inputClass} resize-none text-base`}
          />
        </div>
      )}

      {error && <Alert>{error}</Alert>}

      {happened !== null && (
        <Button type="button" onClick={send} loading={pending} className="self-start">
          Pošalji ocjenu
        </Button>
      )}
    </article>
  );
}
