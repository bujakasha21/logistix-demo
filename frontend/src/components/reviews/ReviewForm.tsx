"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { useT } from "#i18n";
import { submitReview } from "@/app/dashboard/ocjene/actions";
import { Route } from "@/components/offers/parts";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import type { Offer } from "@/lib/offers";
import { msg } from "@/lib/i18n/core";

const LABELS = ["", msg("Loše"), msg("Slabo"), msg("Dobro"), msg("Vrlo dobro"), msg("Odlično")];

/** "Did the job happen?" then stars and a comment about the other side */
export function ReviewForm({ offer, otherName, aboutCarrier }: { offer: Offer; otherName: string; aboutCarrier: boolean }) {
  const t = useT();
  const [happened, setHappened] = useState<boolean | null>(null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const shown = hover || rating;

  const send = () => {
    if (happened && !rating) return setError(t("Izaberi ocjenu od 1 do 5 zvjezdica."));
    start(async () => {
      const result = await submitReview(offer.id, { happened: Boolean(happened), rating: happened ? rating : null, comment: comment.trim() || null });
      setError(result.error ?? "");
    });
  };

  return (
    <article className="card flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Route request={offer.request} className="text-lg font-semibold text-navy-950" />
          <p className="text-sm text-navy-500">
            {offer.agreed_date && t.date(offer.agreed_date)}, {t.km(offer.price_km)}, {t(aboutCarrier ? "prevoznik {name}" : "korisnik {name}", { name: otherName })}
          </p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-semibold text-navy-950">{t("Da li je prevoz obavljen?")}</legend>
        <div className="flex gap-2">
          {[
            [true, t("Da, obavljen je")],
            [false, t("Nije")],
          ].map(([value, label]) => (
            <label
              key={String(value)}
              className="cursor-pointer rounded-lg border border-navy-100 px-4 py-2.5 text-sm font-medium text-navy-700 hover:border-navy-300 has-[:checked]:border-accent-500 has-[:checked]:text-navy-950 has-[:focus-visible]:outline-2"
            >
              <input type="radio" name={`happened-${offer.id}`} className="sr-only" checked={happened === value} onChange={() => setHappened(value as boolean)} />
              {label as string}
            </label>
          ))}
        </div>
      </fieldset>

      {happened && (
        <fieldset className="flex flex-col gap-2">
          <legend className={`mb-2 ${labelClass}`}>{t(aboutCarrier ? "Kako ocjenjuješ prevoznika?" : "Kako ocjenjuješ korisnika?")}</legend>
          <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer p-1 has-[:focus-visible]:outline-2" onMouseEnter={() => setHover(n)}>
                <input type="radio" name={`rating-${offer.id}`} value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${t("{n} od 5", { n })}, ${t(LABELS[n])}`} />
                <Star className={`size-8 ${n <= shown ? "fill-accent-500 text-accent-500" : "text-navy-200"}`} strokeWidth={1.5} aria-hidden />
              </label>
            ))}
            <span className="ml-3 text-sm font-medium text-navy-600">{t(LABELS[shown])}</span>
          </div>
        </fieldset>
      )}

      {happened !== null && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`comment-${offer.id}`} className={labelClass}>
            {t(happened ? "Komentar" : "Šta se desilo?")} <span className="font-normal text-navy-400">{t("(nije obavezno)")}</span>
          </label>
          <textarea
            id={`comment-${offer.id}`}
            rows={2}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t(happened ? "Tačnost, pažnja prema stvarima, komunikacija…" : "Npr. prevoznik nije došao")}
            className={`${inputClass} resize-none text-base`}
          />
        </div>
      )}

      {error && <Alert>{error}</Alert>}

      {happened !== null && (
        <Button type="button" onClick={send} loading={pending} className="self-start">
          {t("Pošalji ocjenu")}
        </Button>
      )}
    </article>
  );
}
