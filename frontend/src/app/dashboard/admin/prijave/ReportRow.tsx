import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useT } from "#i18n";
import { Badge } from "@/components/offers/parts";
import { REPORT_REASONS, type AdminReport } from "@/lib/admin";

/** Waiting for the admin, or how it ended */
export function ReportBadge({ report: r }: { report: AdminReport }) {
  const t = useT();
  if (r.to_answer) return <Badge className="bg-hot-50 text-hot-ink">Novi odgovor</Badge>;
  if (r.status === "open") return null;
  return (
    <Badge className={r.status === "resolved" ? "bg-accent-50 text-accent-ink" : "bg-navy-50 text-navy-500"}>
      {r.status === "resolved" ? "Riješeno" : "Odbačeno"}
      {r.closed_at && ` ${t.date(r.closed_at)}`}
    </Badge>
  );
}

/** One report in the list; everything else is on its page */
export function ReportRow({ report: r }: { report: AdminReport }) {
  const t = useT();
  return (
    <li>
      <Link href={`/dashboard/admin/prijave/${r.id}`} className="group flex items-center gap-4 px-4 py-5 hover:bg-navy-50 sm:px-5">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="font-semibold text-navy-950">{REPORT_REASONS[r.reason]}</h2>
            <ReportBadge report={r} />
            <span className="text-sm text-navy-500 sm:ml-auto">{t.date(r.created_at)}</span>
          </div>
          <p className="text-sm text-navy-500">
            <span className="font-medium text-navy-800">{r.reporter.name}</span> prijavljuje: <span className="font-medium text-navy-800">{r.subject.name}</span>
            {r.subject_blocked && <span className="font-medium text-hot-ink">, blokiran</span>}
            {r.subject_reports > 1 && <span className="font-medium text-hot-ink">, ukupno prijava: {r.subject_reports}</span>}
          </p>
          <p className="line-clamp-2 wrap-anywhere text-navy-800">{r.details}</p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-navy-400 group-hover:text-icon-hover" aria-hidden />
      </Link>
    </li>
  );
}
