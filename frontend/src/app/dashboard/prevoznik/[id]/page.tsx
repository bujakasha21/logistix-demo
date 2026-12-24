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
import { plural } from "@/lib/format";
import { requireProfile } from "@/lib/profile";
import { CATEGORIES, CATEGORY_ICONS, formatDate } from "@/lib/requests";
import { formatRating } from "@/lib/reviews";
import { payloadClass } from "@/lib/vehicles";

export async function generateMetadata({ params }: PageProps<"/dashboard/prevoznik/[id]">): Promise<Metadata> {
  const { id } = await params;
  const carrier = await getCarrierPublic(decodeURIComponent(id));
  return { title: carrier.display_name };
}

/** "2026-12-14..." → "decembar 2026." */
const monthYear = (iso: string) => new Date(iso).toLocaleDateString("sr-Latn-BA", { month: "long", year: "numeric" });

export default async function Page({ params }: PageProps<"/dashboard/prevoznik/[id]">) {
  const { id } = await params;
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
            {c.company_verified && <BadgeCheck className="size-6 shrink-0 text-accent-ink" aria-label="Potvrđena firma" />}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-navy-500">
            <span>{c.type === "company" ? "Firma" : "Fizičko lice"}</span>
            {c.base_city && (
              <span className="flex items-center gap-1">
                <MapPin className="size-4 text-navy-300" aria-hidden />
                {c.base_city}
              </span>
            )}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-4 text-navy-300" aria-hidden />
              Na LogistiX-u od {monthYear(c.member_since)}
            </span>
          </p>
        </div>
        {own ? (
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <p className="text-sm text-navy-500">Ovako tvoj profil vide korisnici.</p>
            <Link href="/dashboard/profil" className="text-sm font-medium text-accent-ink hover:underline">
              Uredi profil
            </Link>
          </div>
        ) : (
          profile.role === "customer" && (
            <ButtonLink href={ask} className="h-12 shrink-0 px-6">
              Zatraži ponudu
            </ButtonLink>
          )
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat featured icon={Truck} label="Odrađeni poslovi" value={c.completed_jobs} note={c.completed_jobs ? "preko LogistiX-a" : "još nijedan"} />
        <Stat
          icon={Star}
         
          label="Ocjena"
          value={c.rating !== null ? formatRating(c.rating) : "–"}
          note={c.rating_count ? `${c.rating_count} ${plural(c.rating_count, "ocjena", "ocjene", "ocjena")}` : "još bez ocjena"}
        />
        <Stat icon={Truck} label="Vozila" value={c.vehicles.length} note={c.max_payload_kg ? payloadClass(c.max_payload_kg).toLowerCase() : null} />
        <Stat icon={MapPin} label="Područje" value={c.radius_km ? `${c.radius_km} km` : "–"} note={c.base_city ? `oko ${c.base_city}` : null} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="podrucje">
          <h2 id="podrucje" className="text-lg font-semibold text-navy-950">
            Gdje vozi
          </h2>
          {base ? (
            <RouteMap from={null} to={null} base={base} radiusKm={c.radius_km} />
          ) : (
            <p className="text-sm text-navy-500">Područje još nije podešeno.</p>
          )}
          {c.services.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {c.services.map((s) => {
                const Icon = CATEGORY_ICONS[s];
                return (
                  <li key={s} className="rounded-full flex items-center gap-2 border border-navy-100 px-3 py-1.5 text-sm text-navy-700">
                    {Icon && <Icon className="size-4 text-hot-ink" strokeWidth={1.75} aria-hidden />}
                    {CATEGORIES[s] ?? s}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="vozila">
          <h2 id="vozila" className="text-lg font-semibold text-navy-950">
            Vozila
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
            <p className="text-sm text-navy-500">Prevoznik još nije dodao vozila.</p>
          )}
        </section>
      </div>

      <section className="card flex flex-col p-5 sm:p-6" aria-labelledby="ocjene">
        <h2 id="ocjene" className="text-lg font-semibold text-navy-950">
          Ocjene korisnika
        </h2>
        {c.reviews.length ? (
          <ul className="mt-2 flex flex-col divide-y divide-navy-100">
            {c.reviews.map((r, i) => (
              <li key={i} className="flex flex-col gap-1.5 py-4">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex" aria-label={`${r.rating} od 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className={`size-4 ${n <= r.rating ? "fill-hot text-hot" : "text-navy-200"}`} aria-hidden />
                    ))}
                  </span>
                  <span className="font-semibold text-navy-950">{r.author_name}</span>
                  <span className="text-sm text-navy-500">
                    {r.pickup_city} → {r.dropoff_city}, {formatDate(r.created_at)}
                  </span>
                </p>
                {r.comment && <p className="text-navy-700">{r.comment}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-navy-500">
            Još nema objavljenih ocjena. Ocjena se pokaže kad obje strane ocijene posao, ili 14 dana poslije.
          </p>
        )}
      </section>

      {!own && profile.role === "customer" && (
        <section className="rounded-2xl shadow-card on-brand flex flex-col gap-4 bg-deep p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-lg font-semibold">Treba ti baš ovaj prevoznik?</p>
            <p className="text-white/70">
              Zahtjev ide samo njemu, drugi prevoznici ga ne vide. {c.display_name} ti pošalje cijenu, pa se dogovorite u porukama.
            </p>
          </div>
          <ButtonLink href={ask} className="h-12 shrink-0 px-6">
            Zatraži ponudu
          </ButtonLink>
        </section>
      )}

      {!own && !profile.is_admin && <ReportButton target="carrier" id={c.user_id} label="Prijavi prevoznika" />}
    </div>
  );
}
