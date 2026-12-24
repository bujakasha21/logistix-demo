import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarDays, MapPin, Star, Truck } from "lucide-react";
import { Avatar } from "@/components/dashboard/Avatar";
import { Stat } from "@/components/dashboard/Lists";
import { RouteMap } from "@/components/offers/RouteMap";
import { VehicleLine } from "@/components/offers/parts";
import { ReportButton } from "@/components/reports/ReportButton";
import { ButtonLink } from "@/components/ui";
import { getCarrierPublic } from "@/lib/dashboard";
import type { T } from "@/lib/i18n/core";
import { getT } from "@/lib/i18n/server";
import { requireProfile } from "@/lib/profile";
import { CATEGORIES, CATEGORY_ICONS } from "@/lib/requests";
import { formatRating } from "@/lib/reviews";
import { payloadClass } from "@/lib/vehicles";

export async function generateMetadata({ params }: PageProps<"/dashboard/prevoznik/[id]">): Promise<Metadata> {
  const { id } = await params;
  const carrier = await getCarrierPublic(decodeURIComponent(id));
  return { title: carrier.display_name };
}

/** "2026-12-14..." → "decembar 2026.", English "December 2026" */
const monthYear = (t: T, iso: string) => new Date(iso).toLocaleDateString(t.lang === "en" ? "en-GB" : "sr-Latn-BA", { month: "long", year: "numeric" });

export default async function Page({ params }: PageProps<"/dashboard/prevoznik/[id]">) {
  const { id } = await params;
  const t = await getT();
  const { user, profile } = await requireProfile();
  const c = await getCarrierPublic(decodeURIComponent(id));
  const own = c.user_id === user.id;
  const base: [number, number] | null = c.base_lat && c.base_lng ? [Number(c.base_lat), Number(c.base_lng)] : null;
  const ask = `/dashboard/zahtjevi/novi?prevoznik=${encodeURIComponent(c.user_id)}`;

  return (
    <div className="flex flex-col gap-6">
      <section className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <Avatar name={c.display_name} image={c.avatar_url} size={80} />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-950 sm:text-3xl">
            <span className="truncate">{c.display_name}</span>
            {c.company_verified && <BadgeCheck className="size-6 shrink-0 text-accent-ink" aria-label={t("Potvrđena firma")} />}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-navy-500">
            <span>{t(c.type === "company" ? "Firma" : "Fizičko lice")}</span>
            {c.base_city && (
              <span className="flex items-center gap-1">
                <MapPin className="size-4 text-navy-300" aria-hidden />
                {c.base_city}
              </span>
            )}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-4 text-navy-300" aria-hidden />
              {t("Na LogistiX-u od {date}", { date: monthYear(t, c.member_since) })}
            </span>
          </p>
        </div>
        {own ? (
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <p className="text-sm text-navy-500">{t("Ovako tvoj profil vide korisnici.")}</p>
            <Link href="/dashboard/profil" className="text-sm font-medium text-accent-ink hover:underline">
              {t("Uredi profil")}
            </Link>
          </div>
        ) : (
          profile.role === "customer" && (
            <ButtonLink href={ask} className="h-12 shrink-0 px-6">
              {t("Zatraži ponudu")}
            </ButtonLink>
          )
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat featured icon={Truck} label={t("Odrađeni poslovi")} value={c.completed_jobs} note={c.completed_jobs ? t("preko LogistiX-a") : t("još nijedan")} />
        <Stat
          icon={Star}
         
          label={t("Ocjena")}
          value={c.rating !== null ? formatRating(t, c.rating) : "–"}
          note={c.rating_count ? `${c.rating_count} ${t.n(c.rating_count, "ocjena", "ocjene", "ocjena")}` : t("još bez ocjena")}
        />
        <Stat icon={Truck} label={t("Vozila")} value={c.vehicles.length} note={c.max_payload_kg ? t(payloadClass(c.max_payload_kg)).toLowerCase() : null} />
        <Stat icon={MapPin} label={t("Područje")} value={c.radius_km ? `${c.radius_km} km` : "–"} note={c.base_city ? t("oko {city}", { city: c.base_city }) : null} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="podrucje">
          <h2 id="podrucje" className="text-lg font-semibold text-navy-950">
            {t("Gdje vozi")}
          </h2>
          {base ? (
            <RouteMap from={null} to={null} base={base} radiusKm={c.radius_km} />
          ) : (
            <p className="text-sm text-navy-500">{t("Područje još nije podešeno.")}</p>
          )}
          {c.services.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {c.services.map((s) => {
                const Icon = CATEGORY_ICONS[s];
                return (
                  <li key={s} className="rounded-full flex items-center gap-2 border border-navy-100 px-3 py-1.5 text-sm text-navy-700">
                    {Icon && <Icon className="size-4 text-hot-ink" strokeWidth={1.75} aria-hidden />}
                    {t(CATEGORIES[s] ?? s)}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="vozila">
          <h2 id="vozila" className="text-lg font-semibold text-navy-950">
            {t("Vozila")}
          </h2>
          {c.vehicles.length ? (
            <ul className="flex flex-col divide-y divide-navy-100">
              {c.vehicles.map((v) => (
                <li key={v.id} className="py-3 first:pt-0">
                  <VehicleLine vehicle={v} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-navy-500">{t("Prevoznik još nije dodao vozila.")}</p>
          )}
        </section>
      </div>

      <section className="card flex flex-col p-5 sm:p-6" aria-labelledby="ocjene">
        <h2 id="ocjene" className="text-lg font-semibold text-navy-950">
          {t("Ocjene korisnika")}
        </h2>
        {c.reviews.length ? (
          <ul className="mt-2 flex flex-col divide-y divide-navy-100">
            {c.reviews.map((r, i) => (
              <li key={i} className="flex flex-col gap-1.5 py-4">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex" aria-label={t("{n} od 5", { n: r.rating })}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className={`size-4 ${n <= r.rating ? "fill-hot text-hot" : "text-navy-200"}`} aria-hidden />
                    ))}
                  </span>
                  <span className="font-semibold text-navy-950">{r.author_name}</span>
                  <span className="text-sm text-navy-500">
                    {r.pickup_city} → {r.dropoff_city}, {t.date(r.created_at)}
                  </span>
                </p>
                {r.comment && <p className="text-navy-700">{r.comment}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-navy-500">
            {t("Još nema objavljenih ocjena. Ocjena se pokaže kad obje strane ocijene posao, ili 14 dana poslije.")}
          </p>
        )}
      </section>

      {!own && profile.role === "customer" && (
        <section className="rounded-2xl shadow-card on-brand flex flex-col gap-4 bg-deep p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-lg font-semibold">{t("Treba ti baš ovaj prevoznik?")}</p>
            <p className="text-white/70">
              {t("Zahtjev ide samo njemu, drugi prevoznici ga ne vide. {name} ti pošalje cijenu, pa se dogovorite u porukama.", { name: c.display_name })}
            </p>
          </div>
          <ButtonLink href={ask} className="h-12 shrink-0 px-6">
            {t("Zatraži ponudu")}
          </ButtonLink>
        </section>
      )}

      {!own && !profile.is_admin && <ReportButton target="carrier" id={c.user_id} label={t("Prijavi prevoznika")} />}
    </div>
  );
}
