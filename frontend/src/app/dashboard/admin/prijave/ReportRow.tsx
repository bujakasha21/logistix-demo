"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Badge } from "@/components/offers/parts";
import { Alert, Button } from "@/components/ui";
import { REPORT_REASONS, type AdminReport } from "@/lib/admin";
import { formatDate } from "@/lib/requests";
import { closeReport } from "../actions";

const SOURCE = { profile: "sa profila prevoznika", request: "sa zahtjeva", conversation: "iz razgovora" };

/** One report: who, about whom, what they wrote, and closing it */
export function ReportRow({ report: r }: { report: AdminReport }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const close = (status: "resolved" | "dismissed") => start(async () => setError((await closeReport(r.id, status)).error ?? ""));
  const userHref = (id: string) => `/dashboard/admin/korisnici?q=${encodeURIComponent(id)}`;

  return (
    <li className="flex flex-col gap-3 px-4 py-5 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="font-semibold text-navy-950">{REPORT_REASONS[r.reason]}</h2>
        {r.status !== "open" && (
          <Badge className={r.status === "resolved" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}>
            {r.status === "resolved" ? "Riješeno" : "Odbačeno"}
            {r.closed_at && ` ${formatDate(r.closed_at)}`}
          </Badge>
        )}
        <span className="text-sm text-navy-400 sm:ml-auto">{formatDate(r.created_at)}</span>
      </div>
      <p className="text-sm text-navy-500">
        Prijavljen je{" "}
        <Link href={userHref(r.subject.user_id)} className="font-semibold text-navy-950 underline underline-offset-2">
          {r.subject.name}
        </Link>{" "}
        ({r.subject_is_carrier ? "prevoznik" : "korisnik"}, {r.subject.email}){r.subject_blocked && <span className="font-medium text-red-600">, blokiran</span>}
        {r.subject_reports > 1 && <span className="font-medium text-hot-ink">, ukupno prijava: {r.subject_reports}</span>}
      </p>
      <p className="max-w-3xl border-l-2 border-navy-200 pl-4 break-words whitespace-pre-line text-navy-800">{r.details}</p>
      <p className="text-sm text-navy-500">
        Poslao{" "}
        <Link href={userHref(r.reporter.user_id)} className="font-medium text-navy-800 hover:underline">
          {r.reporter.name}
        </Link>{" "}
        {SOURCE[r.source]}
        {r.route && `, ${r.route}`}
      </p>
      {r.status === "open" && (
        <div className="flex flex-wrap gap-3">
          <Button type="button" loading={pending} onClick={() => close("resolved")} className="h-9 px-4">
            Označi kao riješeno
          </Button>
          <Button type="button" variant="quiet" disabled={pending} onClick={() => close("dismissed")} className="h-9 px-4">
            Odbaci prijavu
          </Button>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </li>
  );
}
