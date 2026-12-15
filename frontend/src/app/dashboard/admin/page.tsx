import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Stat } from "@/components/dashboard/Lists";
import { inputClass } from "@/components/ui";
import type { AdminUser } from "@/lib/admin";
import { requireProfile } from "@/lib/profile";
import { apiFetch } from "@/lib/session";
import { UserRow } from "./UserRow";

export const metadata: Metadata = { title: "Administracija" };

const VIEWS = {
  svi: { label: "Svi", keep: () => true },
  jib: { label: "JIB za potvrdu", keep: (u: AdminUser) => !!u.carrier?.company_id_number && !u.carrier.company_verified },
  blokirani: { label: "Blokirani", keep: (u: AdminUser) => !!u.blocked_at },
};
type View = keyof typeof VIEWS;

export default async function Page({ searchParams }: PageProps<"/dashboard/admin">) {
  const { user, profile } = await requireProfile("/dashboard/admin");
  // Not a link anyone else sees; for them the page does not exist
  if (!profile.is_admin) notFound();

  const { q: rawQ, prikaz } = await searchParams;
  const q = typeof rawQ === "string" ? rawQ.slice(0, 100) : "";
  const view: View = typeof prikaz === "string" && prikaz in VIEWS ? (prikaz as View) : "svi";
  const all = await apiFetch<AdminUser[]>(`/admin/users?q=${encodeURIComponent(q)}`);
  const shown = all.filter(VIEWS[view].keep);
  const href = (v: View) => `/dashboard/admin?${new URLSearchParams({ ...(q && { q }), ...(v !== "svi" && { prikaz: v }) })}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Administracija" text="Korisnici i prevoznici, blokiranje naloga i potvrda firmi (JIB)." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat featured label={q ? "Pronađeno" : "Nalozi"} value={all.length} />
        <Stat label="Prevoznici" value={all.filter((u) => u.role === "carrier").length} />
        <Stat label="JIB čeka potvrdu" value={all.filter(VIEWS.jib.keep).length} href={href("jib")} />
        <Stat label="Blokirani" value={all.filter(VIEWS.blokirani.keep).length} href={href("blokirani")} />
      </div>

      <section className="card flex flex-col">
        <div className="flex flex-col gap-4 border-b border-navy-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <nav aria-label="Prikaz" className="flex gap-1">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <Link
                key={v}
                href={href(v)}
                aria-current={v === view ? "page" : undefined}
                className="px-3 py-1.5 text-sm font-medium text-navy-600 hover:bg-navy-50 aria-[current=page]:bg-deep aria-[current=page]:text-white"
              >
                {VIEWS[v].label}
              </Link>
            ))}
          </nav>
          <form className="relative sm:w-80" role="search">
            {view !== "svi" && <input type="hidden" name="prikaz" value={view} />}
            <Search className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-navy-400" aria-hidden />
            <input name="q" defaultValue={q} placeholder="Ime, email ili naziv firme" aria-label="Pretraga" className={`${inputClass} pl-6`} />
          </form>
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
