import Link from "next/link";
import { Check } from "lucide-react";
import { Stat } from "@/components/dashboard/Lists";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { NAV, ROLE_LABEL, areaOf } from "@/components/dashboard/nav";
import { getCarrierProfile, getVehicles } from "@/lib/carrier";
import { getCarrierStats, getDeletionStatus, getMyStats, getPushKey } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/core";
import { requireProfile } from "@/lib/profile";
import { AvatarUpload } from "@/components/AvatarUpload";
import { LangToggle } from "@/components/LangToggle";
import { CarrierSummary } from "./CarrierSummary";
import { DeleteAccount } from "./DeleteAccount";
import { Earnings } from "./Earnings";
import { PushSwitch } from "./PushSwitch";
import { ProfileForm } from "./ProfileForm";
import { InstallApp } from "./InstallApp";
import { RideMails } from "./RideMails";
import { RoleSwitch } from "./RoleSwitch";

export const generateMetadata = pageTitle("Profil");

export default async function Page() {
  const { user, profile } = await requireProfile("/dashboard/profil");
  const t = await getT();
  const area = areaOf(profile);
  const carrierView = area === "carrier";
  const [stats, business, carrier, vehicles, deletion, pushKey] = await Promise.all([
    getMyStats(),
    carrierView ? getCarrierStats() : null,
    carrierView ? getCarrierProfile() : null,
    carrierView ? getVehicles() : [],
    getDeletionStatus(),
    getPushKey(),
  ]);
  const carrierReady = carrier !== null && carrier.setup_step >= 4;
  const more = NAV[area].filter((item) => !item.mobile);

  const checklist = [
    { label: msg("Profilna slika"), done: Boolean(user.image), hint: msg("Ljudi radije biraju profil sa slikom.") },
    { label: msg("Telefon"), done: Boolean(profile.phone), hint: msg("Potreban kad dogovoriš posao.") },
    { label: msg("Grad"), done: Boolean(profile.city) },
    ...(carrierView
      ? [{ label: msg("Profil prevoznika"), done: carrierReady, href: "/pocetak/prevoznik" }]
      : []),
  ];
  const done = checklist.filter((c) => c.done).length;
  const percent = Math.round((done / checklist.length) * 100);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <AvatarUpload name={user.name} image={user.image ?? null} />
        <div>
          <h1 className="text-3xl font-bold text-navy-950 sm:text-4xl">{user.name}</h1>
          <p className="mt-1 text-navy-500">
            {t(ROLE_LABEL[area])}, {t("član od {date}", { date: t.date(profile.created_at) })}
          </p>
          <p className="text-sm text-navy-400">{user.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <div className="flex flex-col gap-6">
          {area !== "admin" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {/* A carrier's own numbers are the jobs they drive, not the requests they post */}
              {business ? <Stat label={t("dogovorenih poslova")} value={business.jobs_upcoming} /> : <Stat label={t("zahtjeva ukupno")} value={stats.requests_total} />}
              <Stat label={t("završenih poslova")} value={business ? business.jobs_done : stats.completed_jobs} />
              {carrierView ? <Stat label={t("vozila")} value={stats.vehicles} /> : <Stat label={t("aktivnih zahtjeva")} value={stats.requests_open} />}
            </div>
          )}

          <section className="card p-5 sm:p-6">
            <h2 className="mb-6 text-lg font-semibold text-navy-950">{t("Podaci")}</h2>
            <ProfileForm phone={profile.phone} city={profile.city} />
            <div className="mt-8 flex items-center justify-between gap-4 border-t border-navy-100 pt-4">
              <p className="font-medium text-navy-950">{t("Jezik")}</p>
              <LangToggle />
            </div>
          </section>

          {carrier && carrierReady && <CarrierSummary carrier={carrier} vehicles={vehicles} phone={profile.phone} />}

          {(pushKey || (carrier && carrierReady)) && (
            <section className="card flex flex-col gap-4 p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-navy-950">{t("Obavještenja")}</h2>
              {pushKey && <PushSwitch setup={{ key: pushKey, userId: user.id }} />}
              {carrier && carrierReady && (
                <div className={pushKey ? "border-t border-navy-100 pt-4" : undefined}>
                  <RideMails on={carrier.ride_mails} />
                </div>
              )}
            </section>
          )}

          {area !== "admin" && (
            <section className="card p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold text-navy-950">{t("Uloga")}</h2>
              <RoleSwitch role={profile.role} />
            </section>
          )}

          {area !== "admin" && (
            <section className="card p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-navy-950">{t("Brisanje naloga")}</h2>
              {deletion.waiting_until ? (
                <p className="mt-2 text-navy-600">
                  {t("Imaš dogovoren prevoz i druga strana računa na tebe. Nalog možeš obrisati poslije {date}", { date: t.date(deletion.waiting_until) })}
                </p>
              ) : (
                <>
                  <p className="mt-2 mb-5 text-navy-600">{t("Briše nalog i tvoje podatke zauvijek. Prvo ti na mail šaljemo link za potvrdu.")}</p>
                  <DeleteAccount email={user.email} />
                </>
              )}
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <section className="card p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold text-navy-950">{t("Popunjenost profila")}</h2>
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
                        {t(item.label)}
                      </Link>
                    ) : (
                      <span className={item.done ? "text-navy-500" : "font-medium text-navy-950"}>{t(item.label)}</span>
                    )}
                    {!item.done && "hint" in item && item.hint && (
                      <span className="mt-0.5 block text-navy-500">
                        {item.label === "Profilna slika" && <span className="mr-1 font-semibold text-accent-ink">{t("Preporučeno.")}</span>}
                        {t(item.hint)}
                      </span>
                    )}
                    <span className="sr-only">{` (${t(item.done ? "urađeno" : "nije urađeno")})`}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {business && <Earnings stats={business} />}

          <InstallApp />

          <nav aria-label={t("Ostalo")} className="flex flex-col lg:hidden">
            {more.map((item) => (
              <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-lg px-1 py-3 text-navy-800 hover:text-navy-950">
                <item.icon className="size-[18px] text-navy-400" strokeWidth={1.75} aria-hidden />
                {t(item.label)}
              </Link>
            ))}
          </nav>

          <SignOutButton className="self-start text-sm font-semibold text-navy-500 hover:text-hot-ink" />
        </aside>
      </div>
    </div>
  );
}
