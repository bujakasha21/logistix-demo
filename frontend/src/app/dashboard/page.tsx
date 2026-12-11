import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { CarrierList, Empty, RequestList, Section, Stat } from "@/components/dashboard/Lists";
import { getCarrierProfile } from "@/lib/carrier";
import { EarningsChart } from "@/components/dashboard/EarningsChart";
import { FuelCard } from "@/components/dashboard/FuelCard";
import type { CarrierStats } from "@/lib/analytics";
import {
  getCarrierStats,
  getCarriers,
  getFuelPrices,
  getMyOffers,
  getMyStats,
  getNearbyRequests,
  getOpenRequests,
} from "@/lib/dashboard";
import { formatNumber, plural } from "@/lib/format";
import { requireProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Pregled" };

const more = "text-sm font-medium text-navy-500 hover:text-navy-950";

export default async function Page() {
  const { user, profile } = await requireProfile();
  const firstName = user.name.split(" ")[0];
  const carrierView = profile.role === "carrier";
  const [stats, requests, carriers, carrier, nearby, offers, carrierStats, fuel] = await Promise.all([
    getMyStats(),
    getOpenRequests(),
    getCarriers(),
    carrierView ? getCarrierProfile() : null,
    carrierView ? getNearbyRequests() : [],
    getMyOffers(),
    carrierView ? getCarrierStats().catch(() => null) : null,
    carrierView ? getFuelPrices().catch(() => null) : null,
  ]);
  const waiting = offers.filter((o) => o.status === "pending").length;
  const agreed = offers.filter((o) => o.status === "accepted").length;
  const unfinished = carrierView && (carrier?.setup_step ?? 0) < 4;

  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-4xl font-bold text-navy-950 sm:text-5xl">Zdravo, {firstName}</h1>
        {!carrierView && (
          <ButtonLink href="/dashboard/zahtjevi/novi" className="h-12 px-6">
            Objavi zahtjev
          </ButtonLink>
        )}
      </div>

      {unfinished && (
        <div className="flex flex-col gap-4 on-brand rounded-lg bg-brand p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-lg font-semibold">Završi profil prevoznika da bi dobijao ture.</p>
          <ButtonLink href="/pocetak/prevoznik" className="shrink-0">
            Nastavi
          </ButtonLink>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {carrierView ? (
          <>
            <Stat label="novih tura u tvom krugu" value={nearby.filter((r) => !r.my_offer_status || r.my_offer_status === "withdrawn").length} href="/dashboard/ture" />
            <Stat label="ponuda čeka odgovor" value={waiting} href="/dashboard/ture?prikaz=ponude" />
            <Stat label="dogovorenih poslova" value={agreed} href="/dashboard/ture?prikaz=dogovoreno" />
            <Stat label="vozila" value={stats.vehicles} href="/dashboard/vozila" />
          </>
        ) : (
          <>
            <Stat label="aktivnih zahtjeva" value={stats.requests_open} href="/dashboard/zahtjevi" />
            <Stat label="zahtjeva ukupno" value={stats.requests_total} href="/dashboard/zahtjevi" />
            <Stat label="ponuda čeka tvoj odgovor" value={waiting} href="/dashboard/ponude" />
            <Stat label="prevoznika na LogistiX-u" value={carriers.length} />
          </>
        )}
      </div>

      {carrierView && carrierStats && <Business stats={carrierStats} fuel={<FuelCard fuel={fuel} />} />}

      <div className="grid gap-14 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <Section
          title="Oglasi"
          count={requests.length}
          action={!carrierView && <Link href="/dashboard/zahtjevi" className={more}>Moji zahtjevi</Link>}
        >
          {requests.length ? (
            <RequestList requests={requests} href={carrierView ? (id) => `/dashboard/ture/${id}` : undefined} />
          ) : (
            <Empty>Trenutno nema otvorenih oglasa.</Empty>
          )}
        </Section>
        <Section title="Prevoznici" count={carriers.length}>
          {carriers.length ? (
            <CarrierList carriers={carriers} />
          ) : (
            <Empty>Još nema prevoznika sa završenim profilom.</Empty>
          )}
        </Section>
      </div>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 border-t border-navy-100 pt-4">
      <dt className="text-sm text-navy-500">{label}</dt>
      <dd className="text-3xl font-semibold text-navy-950 tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-navy-500">{note}</dd>}
    </div>
  );
}

/** Earnings, jobs and offers of a carrier, from their own offers on LogistiX */
function Business({ stats, fuel }: { stats: CarrierStats; fuel: React.ReactNode }) {
  const answered = stats.offers_accepted + stats.offers_rejected;
  return (
    <section className="flex flex-col gap-8" aria-labelledby="poslovanje">
      <div className="flex flex-col gap-1">
        <h2 id="poslovanje" className="text-2xl font-bold text-navy-950">
          Tvoje poslovanje
        </h2>
        <p className="text-sm text-navy-500">
          Posao se računa kao odrađen kad prođe dan prevoza. Iznosi su cijene iz prihvaćenih ponuda.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
        <Figure
          label="Zarađeno"
          value={`${formatNumber(stats.earned_km)} KM`}
          note={stats.upcoming_km ? `+ ${formatNumber(stats.upcoming_km)} KM dogovoreno unaprijed` : undefined}
        />
        <Figure
          label="Odrađeno poslova"
          value={formatNumber(stats.jobs_done)}
          note={stats.jobs_upcoming ? `${stats.jobs_upcoming} ${plural(stats.jobs_upcoming, "posao", "posla", "poslova")} u najavi` : undefined}
        />
        <Figure
          label="Poslano ponuda"
          value={formatNumber(stats.offers_sent)}
          note={stats.offers_pending ? `${stats.offers_pending} čeka odgovor` : undefined}
        />
        <Figure
          label="Prihvaćeno"
          value={stats.acceptance_rate === null ? "—" : `${stats.acceptance_rate} %`}
          note={answered ? `${stats.offers_accepted} od ${answered} odgovorenih ponuda` : "Još nema odgovora na ponude"}
        />
      </dl>
      <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold text-navy-950">Zarada po mjesecima, u KM</h3>
            {stats.avg_job_km !== null && (
              <p className="text-sm text-navy-500">
                Prosječan posao: <span className="font-semibold text-navy-950 tabular-nums">{formatNumber(stats.avg_job_km)} KM</span>
              </p>
            )}
          </div>
          <EarningsChart months={stats.months} />
        </div>
        {fuel}
      </div>
    </section>
  );
}
