import { Badge } from "@/components/offers/parts";
import type { MyReport } from "@/lib/reports";

/** Where a report stands, as its sender (or the person asked about it) sees it */
export function ReportStatus({ report: r }: { report: MyReport }) {
  if (r.to_answer) return <Badge className="bg-hot-50 text-hot-ink">Čeka tvoj odgovor</Badge>;
  if (r.status === "open") return <Badge className="bg-navy-100 text-navy-800">{r.about_me ? "Otvoreno" : "U pregledu"}</Badge>;
  if (r.about_me) return <Badge className="bg-navy-50 text-navy-500">Zatvoreno</Badge>;
  return r.status === "resolved" ? <Badge className="bg-accent-50 text-accent-ink">Riješeno</Badge> : <Badge className="bg-navy-50 text-navy-500">Nema kršenja pravila</Badge>;
}
