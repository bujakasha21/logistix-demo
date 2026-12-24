import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "#i18n";
import { Building2, Package, Pencil, UserRound } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import type { CarrierProfile, Vehicle } from "@/lib/carrier";
import { CATEGORIES, CATEGORY_ICONS } from "@/lib/requests";
import { VEHICLES, VEHICLE_ICONS, payloadClass } from "@/lib/vehicles";

// The widest circle the area step allows; the bar shows the radius against it
const MAX_RADIUS_KM = 300;

const edit = (step: number) => `/pocetak/prevoznik?korak=${step}`;

function Row({ title, step, children }: { title: string; step: number; children: ReactNode }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3 border-t border-navy-100 py-5 sm:flex-row sm:gap-8">
      <h3 className="w-36 shrink-0 text-sm font-medium text-navy-500">{title}</h3>
      <div className="min-w-0 flex-1 text-navy-950">{children}</div>
      <Link
        href={edit(step)}
        className="flex shrink-0 items-center gap-1.5 self-start text-sm font-medium text-navy-500 underline decoration-navy-200 underline-offset-4 hover:text-navy-950"
      >
        {t("Izmijeni")}<span className="sr-only"> {title.toLowerCase()}</span>
      </Link>
    </div>
  );
}

/** What the carrier chose in the setup steps; each part opens its step again */
export function CarrierSummary({ carrier, vehicles, phone }: { carrier: CarrierProfile; vehicles: Vehicle[]; phone: string | null }) {
  const t = useT();
  const company = carrier.type === "company";
  const TypeIcon = company ? Building2 : UserRound;

  return (
    <section id="prevoznik" className="card scroll-mt-28 p-5 sm:p-6" aria-labelledby="prevoznik-naslov">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="prevoznik-naslov" className="text-xl font-bold text-navy-950">
            {t("Profil prevoznika")}
          </h2>
          <p className="mt-1 text-sm text-navy-500">{t("Ovako te vide naručioci kad im pošalješ ponudu.")}</p>
        </div>
        <ButtonLink href={edit(5)} variant="quiet" className="h-10 px-4">
          <Pencil className="size-4" aria-hidden />
          {t("Izmijeni profil")}
        </ButtonLink>
      </div>

      <Row title={t("Ko si")} step={0}>
        <p className="flex items-center gap-2 font-semibold">
          <TypeIcon className="size-4 text-navy-400" aria-hidden />
          {carrier.display_name}
        </p>
        <p className="mt-0.5 text-sm text-navy-500">
          {!company ? t("Fizičko lice") : carrier.company_id_number ? t("Firma, ID {id}", { id: carrier.company_id_number }) : t("Firma")}
          {phone && `, ${phone}`}
        </p>
      </Row>

      <Row title={t("Vozila")} step={2}>
        {vehicles.length ? (
          <ul className="flex flex-col gap-2">
            {vehicles.map((v) => {
              const Icon = VEHICLE_ICONS[v.type] ?? Package;
              return (
                <li key={v.id} className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center overflow-hidden text-navy-400">
                    {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photos are data URLs */}
                    {v.image ? <img src={v.image} alt="" className="rounded-lg size-10 object-cover" /> : <Icon className="size-5" aria-hidden />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{v.name || t(VEHICLES[v.type])}</span>
                    <span className="block text-xs text-navy-500">
                      {t(VEHICLES[v.type])}, {t(payloadClass(v.payload_kg))}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-navy-500">{t("Još nema vozila.")}</p>
        )}
      </Row>

      <Row title={t("Područje")} step={3}>
        <p className="font-semibold">
          {t("{city}, {n} km okolo", { city: carrier.base_city ?? "", n: carrier.radius_km ?? "" })}
        </p>
        {carrier.radius_km && (
          <div className="mt-3 flex items-center gap-3">
            <div className="h-px flex-1 bg-navy-200">
              <div className="h-[3px] -translate-y-px bg-signal" style={{ width: `${Math.min(100, (carrier.radius_km / MAX_RADIUS_KM) * 100)}%` }} />
            </div>
            <span className="text-xs text-navy-500 tabular-nums">{t("do {n} km", { n: MAX_RADIUS_KM })}</span>
          </div>
        )}
      </Row>

      <Row title={t("Vrste tura")} step={4}>
        <ul className="flex flex-wrap gap-2">
          {carrier.services.map((s) => {
            const Icon = CATEGORY_ICONS[s] ?? Package;
            return (
              <li key={s} className="rounded-full flex items-center gap-1.5 bg-navy-50 px-2.5 py-1 text-sm">
                <Icon className="size-3.5 text-navy-400" aria-hidden />
                {t(CATEGORIES[s] ?? s)}
              </li>
            );
          })}
        </ul>
      </Row>
    </section>
  );
}
