import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useT } from "#i18n";
import { BackLink } from "@/components/dashboard/BackLink";
import { REPORT_REASONS, type AdminReportDetail, type ReportFacts, type ReportedMessage } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-data";
import { formatNumber, plural } from "@/lib/format";
import { PROPOSAL_STATUS, messageTime } from "@/lib/messages";
import { getT } from "@/lib/i18n/server";
import { ApiError, apiFetch } from "@/lib/session";
import { ReportBadge } from "../ReportRow";
import { CloseReport } from "./CloseReport";
import { ReportChats } from "./ReportChats";

export const metadata: Metadata = { title: "Prijava" };

const SOURCE = { profile: "s profila prevoznika", request: "sa zahtjeva", conversation: "iz razgovora" };

/** One report: what was written, both conversations, what the app knows about both, and the decision */
export default async function Page({ params }: PageProps<"/dashboard/admin/prijave/[id]">) {
  const { id } = await params;
  const t = await getT();
  await requireAdmin(`/dashboard/admin/prijave/${id}`);
  const r = await apiFetch<AdminReportDetail>(`/admin/reports/${encodeURIComponent(id)}`).catch((error) => {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) notFound();
    throw error;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <BackLink href="/dashboard/admin/prijave">Prijave</BackLink>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">{REPORT_REASONS[r.reason]}</h1>
          <ReportBadge report={r} />
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="flex flex-col gap-6">
          <section className="card flex flex-col gap-4 p-5 sm:p-6">
            <p className="text-lg wrap-anywhere whitespace-pre-line text-navy-950">{r.details}</p>
            <p className="text-sm text-navy-500">
              {r.reporter.name} prijavljuje: {r.subject.name}. Poslano {t.date(r.created_at)} {SOURCE[r.source]}
              {r.route && `, ${r.route}`}
              {r.agreed_date && `. Dogovoreno: ${t.km(r.agreed_km ?? 0)}, ${t.date(r.agreed_date)}`}
            </p>
            {r.status === "open" && <CloseReport id={r.id} />}
          </section>
          <ReportChats report={r} />
          {r.conversation.length > 0 && <Transcript messages={r.conversation} names={{ reporter: r.reporter.name, subject: r.subject.name }} />}
        </div>
        <div className="flex flex-col gap-6">
          <Facts title="Prijavljena osoba" person={r.subject} facts={r.subject_facts} />
          <Facts title="Ko je prijavio" person={r.reporter} facts={r.reporter_facts} />
        </div>
      </div>
    </div>
  );
}

/** What they wrote to each other, read only */
function Transcript({ messages, names }: { messages: ReportedMessage[]; names: { reporter: string; subject: string } }) {
  const t = useT();
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-navy-100 px-4 py-4 sm:px-5">
        <h2 className="font-semibold text-navy-950">Njihov razgovor</h2>
        <p className="mt-0.5 text-sm text-navy-500">Vidiš ga jer je prijava poslana iz njega.</p>
      </div>
      <ol className="flex max-h-[26rem] flex-col gap-4 overflow-y-auto p-4 sm:p-5">
        {messages.map((m) => (
          <li key={m.id} className="text-sm">
            <p className="text-navy-500">
              <span className="font-semibold text-navy-950">{m.author ? names[m.author] : "LogistiX"}</span> {messageTime(t, m.created_at)}
            </p>
            <p className="mt-0.5 wrap-anywhere whitespace-pre-line text-navy-800">
              {m.kind === "proposal"
                ? `Prijedlog: ${t.km(m.price_km ?? 0)}, ${m.transport_date ? t.date(m.transport_date) : ""} (${PROPOSAL_STATUS[m.proposal_status ?? "pending"].toLowerCase()})`
                : m.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** What the app knows without asking anyone; `warn` is what speaks against the person */
function Facts({ title, person, facts: f }: { title: string; person: AdminReportDetail["subject"]; facts: ReportFacts }) {
  // Server component: the time of this request
  // eslint-disable-next-line react-hooks/purity
  const days = Math.floor((Date.now() - new Date(f.member_since).getTime()) / 86_400_000);
  const rows: { label: string; value: string; warn?: boolean }[] = [
    { label: "Nalog otvoren", value: days < 1 ? "danas" : `prije ${days} ${plural(days, "dan", "dana", "dana")}`, warn: days < 7 },
    { label: "Email potvrđen", value: f.email_verified ? "da" : "ne", warn: !f.email_verified },
    { label: "Telefon", value: f.phone_shared_with ? `ima ga još ${f.phone_shared_with} ${plural(f.phone_shared_with, "nalog", "naloga", "naloga")}` : f.has_phone ? "upisan" : "nije upisan", warn: f.phone_shared_with > 0 },
    { label: "Završeni prevozi", value: String(f.completed_jobs) },
    { label: "Ocjena", value: f.rating_average === null ? "nema" : `${formatNumber(f.rating_average)} (${f.rating_count})`, warn: f.rating_average !== null && f.rating_average < 3 },
    ...(f.role === "carrier" ? [{ label: "Firma potvrđena", value: f.company_verified ? "da" : "ne" }] : [{ label: "Otkazani zahtjevi", value: String(f.cancelled_requests), warn: f.cancelled_requests > 2 }]),
    { label: "Nalog prijavilo", value: `${f.reported_by} ${plural(f.reported_by, "osoba", "osobe", "osoba")}`, warn: f.reported_by > 1 },
    { label: "Poslane prijave", value: f.reports_sent_dismissed ? `${f.reports_sent}, odbačeno ${f.reports_sent_dismissed}` : String(f.reports_sent), warn: f.reports_sent_dismissed > 0 },
  ];
  return (
    <section className="card p-5">
      <h2 className="text-sm text-navy-500">{title}</h2>
      <Link href={`/dashboard/admin/korisnici?q=${encodeURIComponent(person.user_id)}`} className="font-semibold text-navy-950 underline decoration-navy-200 underline-offset-4 hover:decoration-accent-500">
        {person.name}
      </Link>
      <p className="truncate text-sm text-navy-500">
        {f.role === "carrier" ? "Prevoznik" : "Korisnik"}, {person.email}
      </p>
      {f.blocked && <p className="mt-1 text-sm font-semibold text-hot-ink">Nalog je blokiran</p>}
      <dl className="mt-4 flex flex-col divide-y divide-navy-100 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4 py-2">
            <dt className="text-navy-500">{row.label}</dt>
            <dd className={`text-right font-medium tabular-nums ${row.warn ? "text-hot-ink" : "text-navy-950"}`}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
