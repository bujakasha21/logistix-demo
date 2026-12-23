import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, Clock, FileText, Handshake, MapPinned, MessagesSquare, Star, Truck, Users } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { CarrierList, Empty, RequestList, Section, Stat } from "@/components/dashboard/Lists";
import { getCarrierProfile } from "@/lib/carrier";
import { EarningsChart } from "@/components/dashboard/EarningsChart";
import { FuelCard } from "@/components/dashboard/FuelCard";
import type { CarrierStats } from "@/lib/analytics";
import { Alerts, type AlertItem } from "@/components/dashboard/Alerts";
import { ToursCard, type TourItem } from "@/components/dashboard/ToursMap";
import {
  getCarrierStats,
  getCarriers,
  getDueReviews,
  getFuelPrices,
  getMyOffers,
  getMyRequests,
  getMyStats,
  getNearbyRequests,
  getOpenRequests,
  getUnread,
  type DueReview,
} from "@/lib/dashboard";
import { OFFER_STATUS } from "@/lib/offers";
import { STATUS, formatDate, formatRange } from "@/lib/requests";
import { formatNumber, plural } from "@/lib/format";
import { requireProfile } from "@/lib/profile";
import { standing, totalXp } from "@/lib/xp";

export const metadata: Metadata = { title: "Pregled" };

const more = "text-sm font-medium text-navy-500 hover:text-navy-950";

/** Today as "YYYY-MM-DD", for comparing with dates from the API */
const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const point = (lat: string | number | null | undefined, lng: string | number | null | undefined): [number, number] | null =>
  lat != null && lng != null ? [Number(lat), Number(lng)] : null;

export default async function Page() {
  const { user, profile } = await requireProfile();
  // Where sign-in leads; an admin has their own overview
  if (profile.is_admin) redirect("/dashboard/admin");
  const firstName = user.name.split(" ")[0];
  const carrierView = profile.role === "carrier";
  const [stats, requests, carriers, carrier, nearby, offers, carrierStats, fuel, mine, due, unread] = await Promise.all([
    getMyStats(),
    getOpenRequests(),
    getCarriers(),
    carrierView ? getCarrierProfile() : null,
    carrierView ? getNearbyRequests() : [],
    getMyOffers(),
    carrierView ? getCarrierStats().catch(() => null) : null,
    carrierView ? getFuelPrices().catch(() => null) : null,
    carrierView ? [] : getMyRequests(),
    getDueReviews().catch(() => [] as DueReview[]),
    getUnread().catch(() => ({ count: 0 })),
  ]);
  const today = isoDay();
  const xp = standing(totalXp(offers));
  const waiting = offers.filter((o) => o.status === "pending").length;
  const agreedOffers = offers.filter((o) => o.status === "accepted");
  const nextJob = agreedOffers.map((o) => o.agreed_date).filter((d): d is string => !!d && d >= today).sort()[0];
  const unfinished = carrierView && (carrier?.setup_step ?? 0) < 4;
  const fresh = nearby.filter((r) => !r.my_offer_status);
  const newToday = fresh.filter((r) => r.created_at.slice(0, 10) === today).length;
  const openMine = mine.filter((r) => r.status === "open" || r.status === "has_offers");
  const withOffers = openMine.filter((r) => r.pending_offers > 0).length;

  // The map: a carrier's tours in their area (nearest first), a customer's own open requests
  const mapped = (carrierView ? [...nearby].sort((a, b) => a.distance_km - b.distance_km) : openMine).flatMap((r) => {
    const from = point(r.pickup_lat, r.pickup_lng);
    const to = point(r.dropoff_lat, r.dropoff_lng);
    if (!from || !to) return [];
    const offer = "my_offer_status" in r ? r.my_offer_status : null;
    const item: TourItem = {
      id: r.id,
      from,
      to,
      label: `${r.pickup_city} → ${r.dropoff_city}`,
      href: carrierView ? `/dashboard/ture/${r.id}` : `/dashboard/zahtjevi/${r.id}`,
      pickup: r.pickup_city,
      dropoff: r.dropoff_city,
      category: r.category,
      date: formatRange(r.transport_date, r.transport_date_to),
      note: "distance_km" in r ? `${r.distance_km} km od tebe` : null,
      status: carrierView ? (offer && offer !== "withdrawn" ? OFFER_STATUS[offer] : null) : STATUS[r.status],
    };
    return [item];
  });

  // What needs attention now
  const alerts: AlertItem[] = [];
  if (due.length)
    alerts.push({
      icon: Star,
      title: `${due.length} ${plural(due.length, "posao čeka", "posla čekaju", "poslova čeka")} ocjenu`,
      text: `${due[0].offer.request.pickup_city} → ${due[0].offer.request.dropoff_city}: da li je prevoz obavljen?`,
      href: "/dashboard/ocjene",
    });
  if (unread.count)
    alerts.push({ icon: MessagesSquare, title: `${unread.count} ${plural(unread.count, "nova poruka", "nove poruke", "novih poruka")}`, text: "Odgovori dok je dogovor svjež.", href: "/dashboard/poruke" });
  if (carrierView && newToday)
    alerts.push({ icon: MapPinned, title: `${newToday} ${plural(newToday, "nova tura", "nove ture", "novih tura")} danas`, text: "U tvom krugu, još bez tvoje ponude.", href: "/dashboard/ture" });
  if (!carrierView && waiting)
    alerts.push({ icon: Clock, title: `${waiting} ${plural(waiting, "ponuda čeka", "ponude čekaju", "ponuda čeka")} tvoj odgovor`, text: "Uporedi cijene i dogovori se u razgovoru.", href: "/dashboard/ponude" });
  if (nextJob)
    alerts.push({ icon: CalendarCheck, title: `Sljedeći prevoz ${formatDate(nextJob)}`, text: "Dogovoreno sa drugom stranom.", href: carrierView ? "/dashboard/ture?prikaz=dogovoreno" : "/dashboard/zahtjevi" });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">Zdravo, {firstName}</h1>
          <p className="mt-1 text-navy-500">
            {carrierView ? "Ture u tvom krugu i tvoje poslovanje na jednom mjestu." : "Tvoji zahtjevi i ponude prevoznika na jednom mjestu."}
          </p>
          {xp.total > 0 && (
            <p className="mt-3 flex items-center gap-3 text-sm text-navy-600 tabular-nums" title={`Još ${xp.missing} XP do nivoa ${xp.level + 1}`}>
              <strong className="text-navy-950">Nivo {xp.level}</strong>
              <span className="h-2 w-32 overflow-hidden rounded-full bg-navy-100" aria-hidden>
                <span className="block h-full rounded-full bg-hot" style={{ width: `${xp.progress * 100}%` }} />
              </span>
              {formatNumber(xp.total)} XP
            </p>
          )}
        </div>
        {!carrierView && (
          <ButtonLink href="/dashboard/zahtjevi/novi" className="h-11 px-5">
            Objavi zahtjev
          </ButtonLink>
        )}
      </div>

      {unfinished && (
        <div className="flex flex-col gap-4 on-brand bg-brand p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-lg font-semibold">Završi profil prevoznika da bi dobijao ture.</p>
          <ButtonLink href="/pocetak/prevoznik" className="shrink-0">
            Nastavi
          </ButtonLink>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {carrierView ? (
          <>
            <Stat
              featured
              icon={MapPinned}
              label="Nove ture u tvom krugu"
              value={fresh.length}
              note={newToday ? `${newToday} ${plural(newToday, "nova", "nove", "novih")} danas` : null}
              href="/dashboard/ture"
            />
            <Stat icon={Clock} label="Ponude čekaju odgovor" value={waiting} note={offers.length ? `od ${offers.length} poslatih` : null} href="/dashboard/ture?prikaz=ponude" />
            <Stat icon={Handshake} label="Dogovoreni poslovi" value={agreedOffers.length} note={nextJob ? `sljedeći ${formatDate(nextJob)}` : null} href="/dashboard/ture?prikaz=dogovoreno" />
            <Stat icon={Truck} label="Vozila" value={stats.vehicles} note={carrier?.base_city ? `baza ${carrier.base_city}` : null} href="/dashboard/vozila" />
          </>
        ) : (
          <>
            <Stat featured icon={Clock} label="Ponude čekaju tvoj odgovor" value={waiting} note={withOffers ? `na ${withOffers} ${plural(withOffers, "zahtjev", "zahtjeva", "zahtjeva")}` : null} href="/dashboard/ponude" />
            <Stat icon={FileText} label="Aktivni zahtjevi" value={stats.requests_open} href="/dashboard/zahtjevi" />
            <Stat icon={Handshake} label="Dogovoreni prevozi" value={agreedOffers.length} note={nextJob ? `sljedeći ${formatDate(nextJob)}` : null} href="/dashboard/zahtjevi" />
            <Stat icon={Users} label="Prevoznici na LogistiX-u" value={carriers.length} />
          </>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {mapped.length ? (
          <ToursCard
            title={carrierView ? "Ture u tvom krugu" : "Tvoji otvoreni zahtjevi"}
            items={mapped}
            base={carrierView ? point(carrier?.base_lat, carrier?.base_lng) : null}
            radiusKm={carrierView ? carrier?.radius_km : null}
            more={carrierView ? { href: "/dashboard/ture", label: "Sve ture" } : { href: "/dashboard/zahtjevi", label: "Svi zahtjevi" }}
          />
        ) : (
          <Empty>{carrierView ? "Trenutno nema tura u tvom krugu." : "Nemaš otvorenih zahtjeva. Objavi zahtjev i prevoznici će ti poslati cijene."}</Empty>
        )}
        <Alerts items={alerts} />
      </div>

      {carrierView && carrierStats && <Business stats={carrierStats} fuel={<FuelCard fuel={fuel} />} />}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Section
          title="Oglasi"
          count={requests.length}
          action={
            !carrierView && (
              <Link href="/dashboard/zahtjevi" className={more}>
                Moji zahtjevi
              </Link>
            )
          }
        >
          {requests.length ? (
            <RequestList requests={requests} href={carrierView ? (id) => `/dashboard/ture/${id}` : undefined} />
          ) : (
            <Empty>Trenutno nema otvorenih oglasa.</Empty>
          )}
        </Section>
        <Section title="Prevoznici" count={carriers.length}>
          {carriers.length ? <CarrierList carriers={carriers} /> : <Empty>Još nema prevoznika sa završenim profilom.</Empty>}
        </Section>
      </div>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 bg-navy-50 p-4">
      <dt className="text-sm font-medium text-navy-600">{label}</dt>
      <dd className="text-2xl font-semibold text-navy-950 tabular-nums sm:text-3xl">{value}</dd>
      {note && <dd className="text-xs text-navy-500">{note}</dd>}
    </div>
  );
}

/** Earnings, jobs and offers of a carrier, from their own offers on LogistiX */
function Business({ stats, fuel }: { stats: CarrierStats; fuel: React.ReactNode }) {
  const answered = stats.offers_accepted + stats.offers_rejected;
  return (
    <section className="flex flex-col gap-6" aria-labelledby="poslovanje">
      <div className="card flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 id="poslovanje" className="text-lg font-semibold text-navy-950">
            Tvoje poslovanje
          </h2>
          <p className="text-sm text-navy-500">Posao se računa kao odrađen kad prođe dan prevoza. Iznosi su cijene iz prihvaćenih ponuda.</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="card flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold text-navy-950">Posljednji mjeseci</h3>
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
