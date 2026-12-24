import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import type { AdminJob } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-data";
import type { RequestStatus } from "@/lib/requests";
import { apiFetch } from "@/lib/session";
import { SearchForm, ViewTabs } from "../parts";
import { JobList } from "./JobList";

export const metadata: Metadata = { title: "Poslovi" };

const VIEWS: Record<string, { label: string; statuses?: RequestStatus[] }> = {
  svi: { label: "Svi" },
  otvoreni: { label: "Otvoreni", statuses: ["open", "has_offers"] },
  dogovoreni: { label: "Dogovoreni i završeni", statuses: ["agreed", "completed", "rated"] },
  zatvoreni: { label: "Otkazani i istekli", statuses: ["cancelled", "expired"] },
};

export default async function Page({ searchParams }: PageProps<"/dashboard/admin/poslovi">) {
  await requireAdmin("/dashboard/admin/poslovi");
  const { q: rawQ, prikaz } = await searchParams;
  const q = typeof rawQ === "string" ? rawQ.slice(0, 100) : "";
  const view = typeof prikaz === "string" && Object.hasOwn(VIEWS, prikaz) ? prikaz : "svi";
  const all = await apiFetch<AdminJob[]>(`/admin/jobs?q=${encodeURIComponent(q)}`);
  const { statuses } = VIEWS[view];
  const shown = statuses ? all.filter((j) => statuses.includes(j.status)) : all;
  const href = (v: string) => `/dashboard/admin/poslovi?${new URLSearchParams({ ...(q && { q }), ...(v !== "svi" && { prikaz: v }) })}`;

  return (
    <div className="flex flex-col">
      <PageHeader title="Poslovi" text="Svi zahtjevi korisnika, sa dogovorenim prevoznikom i cijenom." />
      <section className="card flex flex-col overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-navy-100 p-4 lg:flex-row lg:items-center lg:justify-between sm:px-5">
          <ViewTabs views={VIEWS} current={view} href={href} />
          <SearchForm q={q} view={view === "svi" ? null : view} placeholder="Grad, teret ili korisnik" />
        </div>
        {shown.length ? (
          <div className="px-4 sm:px-5">
            <JobList jobs={shown} />
          </div>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-navy-500">{q ? `Nema poslova za „${q}“.` : "Ovdje nema nijednog posla."}</p>
        )}
      </section>
    </div>
  );
}
