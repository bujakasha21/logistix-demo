import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useT } from "#i18n";
import type { CarrierStats } from "@/lib/analytics";

/** The same numbers as in "Tvoje poslovanje" on the overview, in short */
export function Earnings({ stats }: { stats: CarrierStats }) {
  const t = useT();
  // The last of the months is the current one
  const thisMonth = stats.months.at(-1)?.earned_km ?? 0;
  return (
    <section className="card p-6">
      <h2 className="font-semibold text-navy-950">{t("Zarada")}</h2>
      <p className="mt-3 text-4xl font-semibold text-navy-950 tabular-nums">{t.km(stats.earned_km)}</p>
      <dl className="mt-5 flex flex-col divide-y divide-navy-100 border-t border-navy-100 text-sm">
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-navy-500">{t("Ovaj mjesec")}</dt>
          <dd className="font-medium text-navy-950 tabular-nums">{t.km(thisMonth)}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-navy-500">{t("Dogovoreno unaprijed")}</dt>
          <dd className="font-medium text-navy-950 tabular-nums">{t.km(stats.upcoming_km)}</dd>
        </div>
      </dl>
      <Link href="/dashboard#poslovanje" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent-ink">
        {t("Po mjesecima")}
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
