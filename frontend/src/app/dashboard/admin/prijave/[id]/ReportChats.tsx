"use client";

import { useState } from "react";
import { ReportChat } from "@/components/reports/ReportChat";
import type { AdminReportDetail } from "@/lib/admin";
import { writeAboutReport } from "../../actions";

type Side = "reporter" | "subject";

const PROOF = "Napiši današnji datum na papir, stavi ga pored";

/** Ready-made questions that bring proof without asking for personal documents */
const quickFor = (side: Side, carrier: boolean) =>
  side === "reporter"
    ? [
        { label: "Traži dokaz", text: "Pošalji slike na kojima se vidi šta se desilo: poruke, oglas ili uplatu." },
        { label: "Traži detalje", text: "Kad se to desilo i šta ste se tačno dogovorili?" },
      ]
    : [
        { label: "Traži objašnjenje", text: "Dobili smo pritužbu na tvoj nalog. Želiš li nešto objasniti?" },
        carrier
          ? { label: "Traži sliku vozila", text: `Želimo potvrditi da je vozilo s profila tvoje. ${PROOF} vozila i pošalji sliku.` }
          : { label: "Traži sliku stvari", text: `Želimo potvrditi da je tvoj oglas stvaran. ${PROOF} stvari koje prevoziš i pošalji sliku.` },
      ];

/** The admin's two separate conversations: with the person who reported and with the one who is reported */
export function ReportChats({ report: r }: { report: AdminReportDetail }) {
  const [side, setSide] = useState<Side>("reporter");
  const person = r[side];
  const facts = r[`${side}_facts`];
  const messages = r[`${side}_messages`];
  const waits = (s: Side) => r.status === "open" && r[`${s}_messages`].at(-1)?.from_admin === false;

  const closed = () => {
    if (r.status !== "open") return "Prijava je zatvorena, pa i razgovor.";
    if (facts.is_admin) return "Ovo je tvoj nalog, pa nema kome pisati.";
    if (facts.blocked) return "Nalog je blokiran, pa ne može odgovoriti.";
  };

  return (
    <section className="card overflow-hidden">
      <div role="tablist" aria-label="S kim razgovaraš" className="grid grid-cols-2 border-b border-navy-100">
        {(["reporter", "subject"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={side === s}
            onClick={() => setSide(s)}
            className="flex min-w-0 flex-col gap-0.5 border-b-2 border-transparent px-4 py-3.5 text-left hover:bg-navy-50 aria-selected:border-active sm:px-5"
          >
            <span className="text-xs text-navy-500">{s === "reporter" ? "Ko je prijavio" : "Prijavljena osoba"}</span>
            <span className="flex items-center gap-2 font-semibold text-navy-950">
              <span className="truncate">{r[s].name}</span>
              {waits(s) && <span className="size-2 shrink-0 rounded-full bg-hot" role="img" aria-label="Novi odgovor" />}
            </span>
          </button>
        ))}
      </div>
      <ReportChat
        // Each side keeps its own draft and photos, so nothing meant for one is sent to the other
        key={side}
        messages={messages}
        viewer="admin"
        otherName={person.name}
        empty={
          side === "reporter"
            ? "Pitaj za dokaz ili detalje. Odgovor i slike stižu ovdje, a ti dobijaš obavještenje."
            : "Ova osoba još ne zna za prijavu. Kad joj pišeš, saznaće da postoji pritužba, ali ne i ko ju je poslao. Nemoj to otkriti u poruci."
        }
        quick={quickFor(side, facts.role === "carrier")}
        closed={closed()}
        onSend={(body, photos) => writeAboutReport(r.id, side, body, photos)}
      />
    </section>
  );
}
