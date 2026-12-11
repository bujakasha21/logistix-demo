"use client";

import { useState } from "react";

const STEPS = {
  customer: [
    { title: "Opiši prevoz", text: "Šta, odakle, dokle i kada. Manje od minute." },
    { title: "Stižu ponude", text: "Prevoznici iz tog područja šalju cijenu i termin, sve na jednom mjestu." },
    { title: "Izaberi i ocijeni", text: "Prihvatiš ponudu, dobiješ kontakt, a poslije posla ostaviš ocjenu." },
  ],
  carrier: [
    { title: "Upiši vozila i područje", text: "Nosivost, dimenzije i gradove u kojima voziš. Jednom." },
    { title: "Gledaj ture u blizini", text: "Vidiš samo zahtjeve koji odgovaraju tvom području i vozilima." },
    { title: "Pošalji ponudu i vozi", text: "Kad korisnik prihvati, dobiješ kontakt. Dobre ocjene donose nove poslove." },
  ],
};

type Side = keyof typeof STEPS;

export function HowItWorks() {
  const [side, setSide] = useState<Side>("customer");

  return (
    <div>
      <div role="tablist" aria-label="Za koga" className="inline-flex gap-1 rounded-lg bg-surface p-1">
        {(
          [
            ["customer", "Trebam prevoz"],
            ["carrier", "Ja sam prevoznik"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={side === value}
            onClick={() => setSide(value)}
            className="rounded-md border border-transparent px-4 py-2 text-sm font-semibold text-navy-500 transition-colors hover:text-navy-900 aria-selected:border-active aria-selected:text-active-ink dark:aria-selected:bg-active-bg"
          >
            {label}
          </button>
        ))}
      </div>

      {/* A real sequence, so the steps sit on one route line with numbered stops */}
      <ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
        <span
          className="absolute top-4 bottom-4 left-4 border-l-2 border-dashed border-navy-200 md:top-4 md:right-8 md:bottom-auto md:left-4 md:border-t-2 md:border-l-0"
          aria-hidden
        />
        {STEPS[side].map((step, i) => (
          <li key={step.title} className="relative pl-14 md:pl-0">
            <span className="absolute top-0 left-0 grid size-8 place-items-center bg-brand text-sm font-bold text-white md:relative">
              {i + 1}
            </span>
            <h3 className="text-xl font-bold text-navy-950 md:mt-6">{step.title}</h3>
            <p className="mt-2 max-w-xs leading-relaxed text-navy-600">{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
