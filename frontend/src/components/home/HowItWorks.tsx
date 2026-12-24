"use client";

import { useState } from "react";
import { useT } from "#i18n";
import { msg } from "@/lib/i18n/core";

const STEPS = {
  customer: [
    { title: msg("Opiši prevoz"), text: msg("Šta, odakle, dokle i kada. Manje od minute.") },
    { title: msg("Stižu ponude"), text: msg("Prevoznici iz tog područja šalju cijenu i termin, sve na jednom mjestu.") },
    { title: msg("Izaberi i ocijeni"), text: msg("Prihvatiš ponudu, dobiješ kontakt, a poslije posla ostaviš ocjenu.") },
  ],
  carrier: [
    { title: msg("Upiši vozila i područje"), text: msg("Nosivost, dimenzije i gradove u kojima voziš. Jednom.") },
    { title: msg("Gledaj ture u blizini"), text: msg("Vidiš samo zahtjeve koji odgovaraju tvom području i vozilima.") },
    { title: msg("Pošalji ponudu i vozi"), text: msg("Kad korisnik prihvati, dobiješ kontakt. Dobre ocjene donose nove poslove.") },
  ],
};

type Side = keyof typeof STEPS;

/** Two columns: the heading and the audience switch on the left, the steps on a vertical line on the right */
export function HowItWorks() {
  const t = useT();
  const [side, setSide] = useState<Side>("customer");

  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
      <div className="flex flex-col items-start gap-8 lg:sticky lg:top-24 lg:self-start">
        <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">{t("Kako radi")}</h2>
        <p className="max-w-md text-lg leading-relaxed text-navy-600">
          {t("Tri koraka od zahtjeva do završenog prevoza, za onoga ko traži prevoz i za onoga ko vozi.")}
        </p>
        <div role="tablist" aria-label={t("Za koga")} className="inline-flex gap-1 rounded-full bg-surface p-1">
          {(
            [
              ["customer", t("Trebam prevoz")],
              ["carrier", t("Ja sam prevoznik")],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              role="tab"
              type="button"
              aria-selected={side === value}
              onClick={() => setSide(value)}
              className="rounded-full border border-transparent px-4 py-2 text-sm font-semibold text-navy-500 transition-colors hover:text-navy-900 aria-selected:border-active aria-selected:text-active-ink dark:aria-selected:bg-active-bg"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* A real sequence: a dot per step, joined by a vertical line that runs from the first dot to the last */}
      <ol className="flex flex-col gap-12 pl-10 sm:gap-16 sm:pl-12">
        {STEPS[side].map((step, i, all) => (
          <li key={step.title} className="relative">
            {i < all.length - 1 && (
              <span aria-hidden className="absolute top-3 -bottom-15 -left-8 w-0.5 -translate-x-1/2 bg-navy-200 sm:-bottom-19 sm:-left-10" />
            )}
            <span
              aria-hidden
              className="absolute top-1 -left-8 size-4 -translate-x-1/2 rounded-full border-2 border-accent-500 bg-surface sm:-left-10"
            />
            <p className="text-sm font-semibold text-navy-400">{t("Korak {n}", { n: i + 1 })}</p>
            <h3 className="mt-1 text-2xl font-semibold text-navy-950">{t(step.title)}</h3>
            <p className="mt-2 max-w-md text-lg leading-relaxed text-navy-600">{t(step.text)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
