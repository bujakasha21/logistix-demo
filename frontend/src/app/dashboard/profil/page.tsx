import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Stat } from "@/components/dashboard/Lists";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { NAV, ROLE_LABEL, areaOf } from "@/components/dashboard/nav";
import { getCarrierProfile, getVehicles } from "@/lib/carrier";
import { getDeletionStatus, getMyStats } from "@/lib/dashboard";
import { requireProfile } from "@/lib/profile";
import { formatDate } from "@/lib/requests";
import { AvatarUpload } from "@/components/AvatarUpload";
import { CarrierSummary } from "./CarrierSummary";
import { DeleteAccount } from "./DeleteAccount";
import { ProfileForm } from "./ProfileForm";
import { InstallApp } from "./InstallApp";
import { RideMails } from "./RideMails";
import { RoleSwitch } from "./RoleSwitch";

export const metadata: Metadata = { title: "Profil" };

export default async function Page() {
  const { user, profile } = await requireProfile("/dashboard/profil");
  const area = areaOf(profile);
  const carrierView = area === "carrier";
  const [stats, carrier, vehicles, deletion] = await Promise.all([
    getMyStats(),
    carrierView ? getCarrierProfile() : null,
    carrierView ? getVehicles() : [],
    getDeletionStatus(),
  ]);
  const carrierReady = carrier !== null && carrier.setup_step >= 4;
  const more = NAV[area].filter((item) => !item.mobile);

  const checklist = [
    { label: "Profilna slika", done: Boolean(user.image), hint: "Ljudi radije biraju profil sa slikom." },
    { label: "Telefon", done: Boolean(profile.phone), hint: "Potreban kad dogovoriš posao." },
    { label: "Grad", done: Boolean(profile.city) },
    ...(carrierView
      ? [{ label: "Profil prevoznika", done: carrierReady, href: "/pocetak/prevoznik" }]
      : []),
  ];
  const done = checklist.filter((c) => c.done).length;
  const percent = Math.round((done / checklist.length) * 100);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <AvatarUpload name={user.name} image={user.image ?? null} />
          <div>
            <h1 className="text-3xl font-bold text-navy-950 sm:text-4xl">{user.name}</h1>
            <p className="mt-1 text-navy-500">
              {ROLE_LABEL[area]}, član od {formatDate(profile.created_at)}
            </p>
            <p className="text-sm text-navy-400">{user.email}</p>
          </div>
        </div>

        {area !== "admin" && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="zahtjeva ukupno" value={stats.requests_total} />
            <Stat label="završenih poslova" value={stats.completed_jobs} />
            {carrierView ? <Stat label="vozila" value={stats.vehicles} /> : <Stat label="aktivnih zahtjeva" value={stats.requests_open} />}
          </div>
        )}

        <section className="card p-5 sm:p-6">
          <h2 className="mb-6 text-lg font-semibold text-navy-950">Podaci</h2>
          <ProfileForm phone={profile.phone} city={profile.city} />
        </section>

        {carrier && carrierReady && <CarrierSummary carrier={carrier} vehicles={vehicles} phone={profile.phone} />}

        {carrier && carrierReady && (
          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-semibold text-navy-950">Obavještenja</h2>
            <RideMails on={carrier.ride_mails} />
          </section>
        )}

        {area !== "admin" && (
          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-semibold text-navy-950">Uloga</h2>
            <RoleSwitch role={profile.role} />
          </section>
        )}

        {area !== "admin" && (
          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-navy-950">Brisanje naloga</h2>
            {deletion.waiting_until ? (
              <p className="mt-2 text-navy-600">
                Imaš dogovoren prevoz i druga strana računa na tebe. Nalog možeš obrisati poslije {formatDate(deletion.waiting_until)}
              </p>
            ) : (
              <>
                <p className="mt-2 mb-5 text-navy-600">Briše nalog i tvoje podatke zauvijek. Prvo ti na mail šaljemo link za potvrdu.</p>
                <DeleteAccount email={user.email} />
              </>
            )}
          </section>
        )}
      </div>

      <aside className="flex flex-col gap-10">
        <section className="card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold text-navy-950">Popunjenost profila</h2>
            <span className="text-2xl font-bold text-navy-950 tabular-nums">{percent}%</span>
          </div>
          <div className="mt-4 h-px bg-navy-200">
            <div className="bg-hot" style={{ width: `${percent}%`, height: `${1 + (percent / 100) * 3}px` }} />
          </div>
          <ul className="mt-6 flex flex-col gap-4">
            {checklist.map((item) => (
              <li key={item.label} className="flex gap-3">
                <span
                  className={`rounded-full mt-0.5 grid size-5 shrink-0 place-items-center ${item.done ? "bg-hot text-on-hot" : "bg-navy-50 text-transparent"}`}
                  aria-hidden
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
                <span className="text-sm">
                  {"href" in item && item.href && !item.done ? (
                    <Link href={item.href} className="font-medium text-navy-950 underline decoration-signal underline-offset-4">
                      {item.label}
                    </Link>
                  ) : (
                    <span className={item.done ? "text-navy-500" : "font-medium text-navy-950"}>{item.label}</span>
                  )}
                  {!item.done && "hint" in item && item.hint && (
                    <span className="mt-0.5 block text-navy-500">
                      {item.label === "Profilna slika" && <span className="mr-1 font-semibold text-accent-ink">Preporučeno.</span>}
                      {item.hint}
                    </span>
                  )}
                  <span className="sr-only">{item.done ? " (urađeno)" : " (nije urađeno)"}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <InstallApp />

        <nav aria-label="Ostalo" className="flex flex-col lg:hidden">
          {more.map((item) => (
            <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-lg px-1 py-3 text-navy-800 hover:text-navy-950">
              <item.icon className="size-[18px] text-navy-400" strokeWidth={1.75} aria-hidden />
              {item.label}
            </Link>
          ))}
        </nav>

        <SignOutButton className="self-start text-sm font-semibold text-navy-500 hover:text-hot-ink" />
      </aside>
    </div>
  );
}
