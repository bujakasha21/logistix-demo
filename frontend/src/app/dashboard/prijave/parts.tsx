import { useT } from "#i18n";
import { Badge } from "@/components/offers/parts";
import type { MyReport } from "@/lib/reports";

/** Where a report stands, as its sender (or the person asked about it) sees it */
export function ReportStatus({ report: r }: { report: MyReport }) {
  const t = useT();
  if (r.to_answer) return <Badge className="bg-hot-50 text-hot-ink">{t("Čeka tvoj odgovor")}</Badge>;
  if (r.status === "open") return <Badge className="bg-navy-100 text-navy-800">{t(r.about_me ? "Otvoreno" : "U pregledu")}</Badge>;
  if (r.about_me) return <Badge className="bg-navy-50 text-navy-500">{t("Zatvoreno")}</Badge>;
  return r.status === "resolved" ? <Badge className="bg-accent-50 text-accent-ink">{t("Riješeno")}</Badge> : <Badge className="bg-navy-50 text-navy-500">{t("Nema kršenja pravila")}</Badge>;
}
