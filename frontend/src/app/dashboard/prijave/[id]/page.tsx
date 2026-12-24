import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { writeToAdmin } from "@/app/dashboard/report-actions";
import { BackLink } from "@/components/dashboard/BackLink";
import { ReportChat } from "@/components/reports/ReportChat";
import { REPORT_REASONS } from "@/lib/admin";
import { getT } from "@/lib/i18n/server";
import { requireProfile } from "@/lib/profile";
import type { MyReportThread } from "@/lib/reports";
import { ApiError, apiFetch } from "@/lib/session";
import { ReportStatus } from "../parts";

// "Prijava" alone is the sign-in page in the dictionary; the counted form is the report
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT()).n(1, "Prijava", "Prijave", "Prijava") });

/** One report with the conversation with the admin about it */
export default async function Page({ params }: PageProps<"/dashboard/prijave/[id]">) {
  const { id } = await params;
  const t = await getT();
  await requireProfile(`/dashboard/prijave/${id}`);
  const report = await apiFetch<MyReportThread>(`/me/reports/${encodeURIComponent(id)}`).catch((error) => {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) notFound();
    throw error;
  });

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <BackLink href="/dashboard/prijave">{t("Moje prijave")}</BackLink>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">{report.about_me ? t("Pitanje administratora") : t("Prijava: {name}", { name: report.subject_name ?? "" })}</h1>
          <ReportStatus report={report} />
        </div>
      </div>
      {report.details && report.reason && (
        <section className="card flex flex-col gap-2 p-5">
          <h2 className="font-semibold text-navy-950">{t(REPORT_REASONS[report.reason])}</h2>
          <p className="wrap-anywhere whitespace-pre-line text-navy-800">{report.details}</p>
          <p className="text-sm text-navy-500">{t("Poslano {date}", { date: t.date(report.created_at) })}</p>
        </section>
      )}
      <section className="card overflow-hidden">
        <h2 className="border-b border-navy-100 px-4 py-4 font-semibold text-navy-950 sm:px-5">{t("Razgovor s administratorom")}</h2>
        <ReportChat
          messages={report.messages}
          viewer="user"
          otherName={t("Administrator")}
          empty={t("Ako imaš dokaz, pošalji ga ovdje: slike poruka, oglasa ili uplate. Lozinke, brojeve kartica i lična dokumenta ne šalji.")}
          closed={report.status === "open" ? undefined : t("Razgovor je zatvoren.")}
          onSend={writeToAdmin.bind(null, report.id)}
        />
      </section>
    </div>
  );
}
