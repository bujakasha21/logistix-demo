import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Banknote, CalendarCheck, FileText, Flag, Users, type LucideIcon } from "lucide-react";
import { EarningsChart } from "@/components/dashboard/EarningsChart";
import { Empty, Section, Stat } from "@/components/dashboard/Lists";
import { PageHeader } from "@/components/dashboard/PageHeader";
import type { AdminJob } from "@/lib/admin";
import { getAdminOverview, requireAdmin } from "@/lib/admin-data";
import { formatNumber, plural } from "@/lib/format";
import { formatKm } from "@/lib/offers";
import { apiFetch } from "@/lib/session";
import { JobList } from "./poslovi/JobList";

export const metadata: Metadata = { title: "Administracija" };

export default async function Page() {
  await requireAdmin();
  const [o, jobs] = await Promise.all([getAdminOverview(), apiFetch<AdminJob[]>("/admin/jobs")]);
  const agreed = o.jobs_done + o.jobs_upcoming;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Administracija" text="Šta se dešava na LogistiX-u." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat featured icon={Banknote} label="Promet završenih poslova" value={formatKm(o.done_km)} note={o.upcoming_km ? `još ${formatKm(o.upcoming_km)} dogovoreno` : null} />
        <Stat
          icon={CalendarCheck}
          label="Dogovoreni poslovi"
          value={agreed}
          note={agreed ? `${o.jobs_done} ${plural(o.jobs_done, "završen", "završena", "završenih")}, prosjek ${formatKm(o.avg_job_km ?? 0)}` : "još nijedan"}
          href="/dashboard/admin/poslovi?prikaz=dogovoreni"
        />
        <Stat
          icon={FileText}
          label="Zahtjevi"
          value={o.requests}
          note={`${o.requests_open} ${plural(o.requests_open, "otvoren", "otvorena", "otvorenih")}, ${formatNumber(o.offers)} ${plural(o.offers, "ponuda", "ponude", "ponuda")}`}
          href="/dashboard/admin/poslovi"
        />
        <Stat icon={Users} label="Nalozi" value={o.users} note={`${o.carriers} ${plural(o.carriers, "prevoznik", "prevoznika", "prevoznika")}, ${o.new_users} ${plural(o.new_users, "nov", "nova", "novih")} u 30 dana`} href="/dashboard/admin/korisnici" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <Section title="Promet po mjesecima">
          <p className="mb-5 text-sm text-navy-500">Cijene na koje su se dogovorili korisnici i prevoznici. Novac ne ide preko LogistiX-a.</p>
          {o.jobs_done ? <EarningsChart months={o.months} label="Promet" /> : <Empty>Još nema završenih poslova.</Empty>}
        </Section>
        <Section title="Čeka na tebe">
          {o.reports_open || o.jib_waiting ? (
            <ul className="-mx-2 flex flex-col divide-y divide-navy-100">
              {o.reports_open > 0 && <Todo icon={Flag} href="/dashboard/admin/prijave" label="Prijave korisnika" count={o.reports_open} />}
              {o.jib_waiting > 0 && <Todo icon={BadgeCheck} href="/dashboard/admin/korisnici?prikaz=jib" label="Firme za potvrdu (JIB)" count={o.jib_waiting} />}
            </ul>
          ) : (
            <Empty>Nema ničega na čekanju.</Empty>
          )}
        </Section>
      </div>

      <Section
        title="Najnoviji zahtjevi"
        action={
          <Link href="/dashboard/admin/poslovi" className="text-sm font-medium text-navy-500 hover:text-navy-950">
            Svi poslovi
          </Link>
        }
      >
        {jobs.length ? <JobList jobs={jobs.slice(0, 5)} /> : <Empty>Još nema zahtjeva.</Empty>}
      </Section>
    </div>
  );
}

function Todo({ icon: Icon, href, label, count }: { icon: LucideIcon; href: string; label: string; count: number }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-2 py-3.5 font-medium text-navy-950 hover:bg-navy-50">
        <span className="grid size-9 shrink-0 place-items-center bg-hot-50 text-hot-ink">
          <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </span>
        {label}
        <span className="ml-auto text-xl font-semibold tabular-nums">{count}</span>
      </Link>
    </li>
  );
}
