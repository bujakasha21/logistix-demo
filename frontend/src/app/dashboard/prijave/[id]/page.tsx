import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { writeToAdmin } from "@/app/dashboard/report-actions";
import { BackLink } from "@/components/dashboard/BackLink";
import { ReportChat } from "@/components/reports/ReportChat";
import { REPORT_REASONS } from "@/lib/admin";
import { requireProfile } from "@/lib/profile";
import type { MyReportThread } from "@/lib/reports";
import { formatDate } from "@/lib/requests";
import { ApiError, apiFetch } from "@/lib/session";
import { ReportStatus } from "../parts";

export const metadata: Metadata = { title: "Prijava" };

/** One report with the conversation with the admin about it */
export default async function Page({ params }: PageProps<"/dashboard/prijave/[id]">) {
  const { id } = await params;
  await requireProfile(`/dashboard/prijave/${id}`);
  const report = await apiFetch<MyReportThread>(`/me/reports/${encodeURIComponent(id)}`).catch((error) => {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) notFound();
    throw error;
  });

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <BackLink href="/dashboard/prijave">Moje prijave</BackLink>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">{report.about_me ? "Pitanje administratora" : `Prijava: ${report.subject_name}`}</h1>
          <ReportStatus report={report} />
        </div>
      </div>
      {report.details && report.reason && (
        <section className="card flex flex-col gap-2 p-5">
          <h2 className="font-semibold text-navy-950">{REPORT_REASONS[report.reason]}</h2>
          <p className="wrap-anywhere whitespace-pre-line text-navy-800">{report.details}</p>
          <p className="text-sm text-navy-500">Poslano {formatDate(report.created_at)}</p>
        </section>
      )}
      <section className="card overflow-hidden">
        <h2 className="border-b border-navy-100 px-4 py-4 font-semibold text-navy-950 sm:px-5">Razgovor s administratorom</h2>
        <ReportChat
          messages={report.messages}
          viewer="user"
          otherName="Administrator"
          empty="Ako imaš dokaz, pošalji ga ovdje: slike poruka, oglasa ili uplate. Lozinke, brojeve kartica i lična dokumenta ne šalji."
          closed={report.status === "open" ? undefined : "Razgovor je zatvoren."}
          onSend={writeToAdmin.bind(null, report.id)}
        />
      </section>
    </div>
  );
}
