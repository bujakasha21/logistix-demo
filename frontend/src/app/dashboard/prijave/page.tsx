import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Flag } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { REPORT_REASONS } from "@/lib/admin";
import { getT, pageTitle } from "@/lib/i18n/server";
import { requireProfile } from "@/lib/profile";
import type { MyReport } from "@/lib/reports";
import { apiFetch } from "@/lib/session";
import { ReportStatus } from "./parts";

export const generateMetadata = pageTitle("Moje prijave");

/** Reports the user sent, and the admin's questions to them */
export default async function Page() {
  const t = await getT();
  const { profile } = await requireProfile("/dashboard/prijave");
  if (profile.is_admin) redirect("/dashboard/admin/prijave");
  const reports = await apiFetch<MyReport[]>("/me/reports");

  return (
    <>
      <PageHeader title={t("Moje prijave")} text={t("Prijave koje šalješ i pitanja administratora.")} />
      {reports.length ? (
        <ul className="card flex flex-col overflow-hidden divide-y divide-navy-100">
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`/dashboard/prijave/${r.id}`} className="group flex items-center gap-4 px-4 py-4 hover:bg-navy-50 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-navy-950">{r.about_me ? t("Pitanje administratora") : t("Prijava: {name}", { name: r.subject_name ?? "" })}</p>
                  <p className="truncate text-sm text-navy-500">
                    {r.reason && `${t(REPORT_REASONS[r.reason])}, `}
                    {t.date(r.created_at)}
                  </p>
                </div>
                <ReportStatus report={r} />
                <ChevronRight className="size-4 shrink-0 text-navy-400 group-hover:text-icon-hover" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Flag} title={t("Nema prijava")} text={t("Korisnika ili oglas možeš prijaviti iz razgovora, sa ture ili s profila prevoznika. Ovdje onda pratiš šta je s prijavom.")} />
      )}
    </>
  );
}
