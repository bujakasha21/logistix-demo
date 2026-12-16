import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import type { AdminReport } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-data";
import { apiFetch } from "@/lib/session";
import { ViewTabs } from "../parts";
import { ReportRow } from "./ReportRow";

export const metadata: Metadata = { title: "Prijave" };

export default async function Page({ searchParams }: PageProps<"/dashboard/admin/prijave">) {
  await requireAdmin("/dashboard/admin/prijave");
  const { prikaz } = await searchParams;
  const view = prikaz === "zatvorene" ? "zatvorene" : "otvorene";
  const all = await apiFetch<AdminReport[]>("/admin/reports");
  const open = all.filter((r) => r.status === "open");
  const shown = view === "otvorene" ? open : all.filter((r) => r.status !== "open");

  return (
    <div className="flex flex-col">
      <PageHeader title="Prijave" text="Šta su korisnici prijavili. Nalog blokiraš na stranici Korisnici: klikni na ime." />
      <section className="card flex flex-col">
        <div className="border-b border-navy-100 p-4 sm:px-5">
          <ViewTabs
            views={{ otvorene: { label: `Otvorene (${open.length})` }, zatvorene: { label: "Zatvorene" } }}
            current={view}
            href={(v) => `/dashboard/admin/prijave${v === "zatvorene" ? "?prikaz=zatvorene" : ""}`}
          />
        </div>
        {shown.length ? (
          <ul className="flex flex-col divide-y divide-navy-100">
            {shown.map((r) => (
              <ReportRow key={r.id} report={r} />
            ))}
          </ul>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-navy-500">{view === "otvorene" ? "Nema otvorenih prijava." : "Još nema zatvorenih prijava."}</p>
        )}
      </section>
    </div>
  );
}
