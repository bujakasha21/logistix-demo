import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleCheck, Map as MapIcon, MessageSquare, Undo2, type LucideIcon } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { OfferBadge, Route } from "@/components/offers/parts";
import { getCarrierProfile } from "@/lib/carrier";
import { getEmptyTrips, getMyOffers, getNearbyRequests, type EmptyTrip } from "@/lib/dashboard";
import { formatKm } from "@/lib/offers";
import { requireRole } from "@/lib/profile";
import { CATEGORIES, formatRange, type TransportRequest } from "@/lib/requests";
import { DeleteTrip, TripForm } from "./TripForm";

export const metadata: Metadata = { title: "Ture" };

const VIEWS = ["nove", "povratak", "ponude", "dogovoreno"] as const;
type View = (typeof VIEWS)[number];

function Row({ request, lead, aside }: { request: TransportRequest; lead: string; aside: React.ReactNode }) {
  return (
    <li className="relative flex items-center gap-4 rounded-xl px-3 py-4 hover:bg-navy-50">
      <Link href={`/dashboard/ture/${request.id}`} className="absolute inset-0" aria-label={`${request.pickup_city} do ${request.dropoff_city}`} />
      <div className="min-w-0 flex-1 pl-1">
        <Route request={request} className="text-lg font-semibold text-navy-950" />
        <p className="mt-0.5 truncate text-sm text-navy-500">
          <span className="font-medium text-accent-ink">{lead}</span>
          {request.cargo}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 pr-1 text-right text-sm">
        {aside}
        <p className="text-navy-400 tabular-nums">{formatRange(request.transport_date, request.transport_date_to)}</p>
      </div>
    </li>
  );
}

function Trip({ trip }: { trip: EmptyTrip }) {
  return (
    <section className="card p-2 sm:p-3" aria-label={`${trip.from_city} do ${trip.to_city}`}>
      <div className="flex items-center justify-between gap-4 border-b border-navy-100 py-2 pr-1 pl-4">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-2 text-lg font-semibold text-navy-950">
            {trip.from_city}
            <ArrowRight className="size-[0.8em] text-accent-ink" aria-label="do" />
            {trip.to_city}
          </h2>
          <p className="text-sm text-navy-500 tabular-nums">Voziš prazan {formatRange(trip.date_from, trip.date_to)}</p>
        </div>
        <DeleteTrip id={trip.id} route={`${trip.from_city} do ${trip.to_city}`} />
      </div>
      {trip.rides.length ? (
        <ul className="flex flex-col divide-y divide-navy-100">
          {trip.rides.map((r) => (
            <Row
              key={r.id}
              request={r}
              lead={r.detour_km ? `oko ${r.detour_km} km zaobilaska, ` : "tačno na putu, "}
              aside={r.my_offer_status ? <OfferBadge status={r.my_offer_status} /> : <p className="font-medium text-navy-800">{CATEGORIES[r.category]}</p>}
            />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-sm text-navy-500">Na ovom putu još nema zahtjeva za te dane. Čim se pojavi, dobićeš obavještenje.</p>
      )}
    </section>
  );
}

export default async function Page({ searchParams }: PageProps<"/dashboard/ture">) {
  await requireRole("carrier", "/dashboard/ture");
  const { prikaz } = await searchParams;
  const view: View = VIEWS.includes(prikaz as View) ? (prikaz as View) : "nove";
  const [carrier, nearby, offers, trips] = await Promise.all([getCarrierProfile(), getNearbyRequests(), getMyOffers(), getEmptyTrips()]);

  // One list, three views: tours to offer on, offers waiting for an answer, agreed jobs
  const fresh = nearby.filter((r) => !r.my_offer_status);
  const sent = offers.filter((o) => o.status === "pending" || o.status === "rejected").sort((a, b) => Number(a.status !== "pending") - Number(b.status !== "pending"));
  const agreed = offers.filter((o) => o.status === "accepted");
  const today = new Date().toISOString().slice(0, 10);
  // The next agreed job is the likely start of an empty way home
  const nextJob = agreed.filter((o) => o.agreed_date && o.agreed_date >= today).sort((a, b) => a.agreed_date!.localeCompare(b.agreed_date!))[0];
  const home = carrier?.base_city ?? "";
  const start = nextJob?.request.dropoff_city ?? "";
  const area = carrier?.base_city && carrier.radius_km ? `${carrier.base_city} i ${carrier.radius_km} km okolo` : null;

  const tabs: { id: View; label: string; count: number; icon: LucideIcon }[] = [
    { id: "nove", label: "Nove ture", count: fresh.length, icon: MapIcon },
    { id: "povratak", label: "Prazne vožnje", count: trips.length, icon: Undo2 },
    { id: "ponude", label: "Moje ponude", count: sent.filter((o) => o.status === "pending").length, icon: MessageSquare },
    { id: "dogovoreno", label: "Dogovoreno", count: agreed.length, icon: CircleCheck },
  ];

  return (
    <>
      <PageHeader
        title="Ture"
        text={area ? `Zahtjevi kojima je utovar ili istovar u krugu: ${area}.` : undefined}
        action={
          <Link href="/pocetak/prevoznik?korak=3" className="text-sm font-medium text-navy-500 underline decoration-navy-200 underline-offset-4 hover:text-navy-950">
            Promijeni područje
          </Link>
        }
      />

      <nav aria-label="Prikaz" className="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto border border-navy-100 bg-card p-1 [scrollbar-width:none]">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.id === "nove" ? "/dashboard/ture" : `/dashboard/ture?prikaz=${tab.id}`}
            aria-current={view === tab.id ? "page" : undefined}
            className="group flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-navy-600 hover:text-navy-950 aria-[current=page]:bg-deep aria-[current=page]:text-white"
          >
            {tab.label}
            <span className="min-w-6 bg-navy-50 px-1.5 py-0.5 text-center text-xs font-semibold text-navy-600 tabular-nums group-aria-[current=page]:bg-white/20 group-aria-[current=page]:text-white">{tab.count}</span>
          </Link>
        ))}
      </nav>

      {view === "nove" &&
        (fresh.length ? (
          <ul className="card flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
            {fresh.map((r) => (
              <Row key={r.id} request={r} lead={`${r.distance_km} km od tebe, `} aside={<p className="font-medium text-navy-800">{CATEGORIES[r.category]}</p>} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={MapIcon}
            title="Nema novih tura u tvom krugu"
            text={area ? "Čim neko objavi prevoz u tvom području, pojaviće se ovdje. Veći radijus donosi više tura." : "Postavi grad i radijus da bismo ti slali ture iz tvog kraja."}
            action={{ href: "/pocetak/prevoznik?korak=3", label: area ? "Povećaj radijus" : "Postavi područje" }}
          />
        ))}

      {view === "povratak" && (
        <div className="flex flex-col gap-6">
          {/* A new key empties the form after a drive is saved */}
          <TripForm key={trips.map((t) => t.id).join()} today={today} from={start === home ? "" : start} to={home} />
          {trips.map((t) => (
            <Trip key={t.id} trip={t} />
          ))}
        </div>
      )}

      {view === "ponude" &&
        (sent.length ? (
          <ul className="card flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
            {sent.map((o) => (
              <Row
                key={o.id}
                request={o.request}
                lead=""
                aside={
                  <span className="flex items-center gap-3">
                    <span className="font-semibold text-navy-950 tabular-nums">{formatKm(o.price_km)}</span>
                    <OfferBadge status={o.status} />
                  </span>
                }
              />
            ))}
          </ul>
        ) : (
          <EmptyState icon={MessageSquare} title="Još nisi poslao ponudu" text="Otvori turu iz svog kruga, upiši cijenu i pošalji ponudu. Ovdje pratiš odgovore." action={{ href: "/dashboard/ture", label: "Pogledaj nove ture" }} />
        ))}

      {view === "dogovoreno" &&
        (agreed.length ? (
          <ul className="card flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
            {agreed.map((o) => (
              <Row
                key={o.id}
                request={o.request}
                lead={o.contact ? `${o.contact.name}${o.contact.phone ? `, ${o.contact.phone}` : ""}. ` : ""}
                aside={<span className="font-semibold text-navy-950 tabular-nums">{formatKm(o.price_km)}</span>}
              />
            ))}
          </ul>
        ) : (
          <EmptyState icon={CircleCheck} title="Još nema dogovorenih poslova" text="Kad korisnik prihvati tvoju ponudu, posao i njegov kontakt pojaviće se ovdje." />
        ))}
    </>
  );
}
