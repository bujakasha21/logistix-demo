import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Stat } from "@/components/dashboard/Lists";
import type { AdminUser } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-data";
import { apiFetch } from "@/lib/session";
import { SearchForm, ViewTabs } from "../parts";
import { UserRow } from "./UserRow";

export const metadata: Metadata = { title: "Korisnici" };

const VIEWS = {
  svi: { label: "Svi", keep: () => true },
  jib: { label: "JIB za potvrdu", keep: (u: AdminUser) => !!u.carrier?.company_id_number && !u.carrier.company_verified },
  blokirani: { label: "Blokirani", keep: (u: AdminUser) => !!u.blocked_at },
};
type View = keyof typeof VIEWS;

export default async function Page({ searchParams }: PageProps<"/dashboard/admin/korisnici">) {
  const { user } = await requireAdmin("/dashboard/admin/korisnici");

  const { q: rawQ, prikaz } = await searchParams;
  const q = typeof rawQ === "string" ? rawQ.slice(0, 100) : "";
  const view: View = typeof prikaz === "string" && prikaz in VIEWS ? (prikaz as View) : "svi";
  const all = await apiFetch<AdminUser[]>(`/admin/users?q=${encodeURIComponent(q)}`);
  const shown = all.filter(VIEWS[view].keep);
  const href = (v: View) => `/dashboard/admin/korisnici?${new URLSearchParams({ ...(q && { q }), ...(v !== "svi" && { prikaz: v }) })}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Korisnici" text="Svi nalozi, blokiranje i potvrda firmi (JIB)." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat featured label={q ? "Pronađeno" : "Nalozi"} value={all.length} />
        <Stat label="Prevoznici" value={all.filter((u) => u.role === "carrier").length} />
        <Stat label="JIB čeka potvrdu" value={all.filter(VIEWS.jib.keep).length} href={href("jib")} />
        <Stat label="Blokirani" value={all.filter(VIEWS.blokirani.keep).length} href={href("blokirani")} />
      </div>

      <section className="card flex flex-col overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-navy-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <ViewTabs views={VIEWS} current={view} href={href} />
          <SearchForm q={q} view={view === "svi" ? null : view} placeholder="Ime, email ili naziv firme" />
        </div>
        {shown.length ? (
          <ul className="flex flex-col divide-y divide-navy-100">
            {shown.map((u) => (
              <UserRow key={u.user_id} user={u} self={u.user_id === user.id} />
            ))}
          </ul>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-navy-500">{q ? `Nema naloga za „${q}“.` : "Ovdje nema nikoga."}</p>
        )}
      </section>
    </div>
  );
}
