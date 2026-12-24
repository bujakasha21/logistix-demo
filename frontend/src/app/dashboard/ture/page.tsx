import Link from "next/link";
import { ArrowRight, CircleCheck, Map as MapIcon, MessageSquare, Navigation, Undo2, type LucideIcon } from "lucide-react";
import { useT } from "#i18n";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { OfferBadge, RequestThumb, Route } from "@/components/offers/parts";
import { getCarrierProfile } from "@/lib/carrier";
import { getEmptyTrips, getMyOffers, getNearbyRequests, type EmptyTrip } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { inProgress, justDelivered } from "@/lib/offers";
import { rewardFor } from "@/lib/xp";
import { requireRole } from "@/lib/profile";
import type { TransportRequest } from "@/lib/requests";
import { DeleteTrip, TripForm } from "./TripForm";
import { GlideTabs } from "@/components/dashboard/GlideTabs";
import { RideCard, RideGrid } from "@/components/offers/RideCard";
import { Delivered } from "@/components/offers/Delivered";
import { CarrierTracking } from "@/components/offers/Tracking";

export const generateMetadata = pageTitle("Ture");

type View = "nove" | "povratak" | "ponude" | "dogovoreno" | "pracenje";

function Row({ request, lead, aside }: { request: TransportRequest; lead: string; aside: React.ReactNode }) {
  const t = useT();
  return (
    <li className="relative flex items-center gap-4 row px-3 py-4">
      <Link href={`/dashboard/ture/${request.id}`} className="absolute inset-0" aria-label={t("{from} do {to}", { from: request.pickup_city, to: request.dropoff_city })} />
      <RequestThumb request={request} />
      <div className="min-w-0 flex-1">
        <Route request={request} className="text-lg font-semibold text-navy-950" />
        <p className="mt-0.5 truncate text-sm text-navy-500">
          <span className="font-medium text-accent-ink">{lead}</span>
          {request.cargo}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 pr-1 text-right text-sm">
        {aside}
        <p className="text-navy-400 tabular-nums">{t.range(request.transport_date, request.transport_date_to)}</p>
      </div>
    </li>
  );
}

function Trip({ trip }: { trip: EmptyTrip }) {
  const t = useT();
  const route = t("{from} do {to}", { from: trip.from_city, to: trip.to_city });
  return (
    <section className="card p-2 sm:p-3" aria-label={route}>
      <div className="flex items-center justify-between gap-4 border-b border-navy-100 py-2 pr-1 pl-4">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-2 text-lg font-semibold text-navy-950">
            {trip.from_city}
            <ArrowRight className="size-[0.8em] text-accent-ink" aria-label={t("do")} />
            {trip.to_city}
          </h2>
          <p className="text-sm text-navy-500 tabular-nums">{t("Voziš prazan {days}", { days: t.range(trip.date_from, trip.date_to) })}</p>
        </div>
        <DeleteTrip id={trip.id} route={route} />
      </div>
      {trip.rides.length ? (
        <div className="p-2">
          <RideGrid>
            {trip.rides.map((r) => (
              <li key={r.id}>
                <RideCard request={r} href={`/dashboard/ture/${r.id}`} corner={r.my_offer_status && <OfferBadge status={r.my_offer_status} />} />
              </li>
            ))}
          </RideGrid>
        </div>
      ) : (
        <p className="px-4 py-5 text-sm text-navy-500">{t("Na ovom putu još nema zahtjeva za te dane. Čim se pojavi, dobićeš obavještenje.")}</p>
      )}
    </section>
  );
}

export default async function Page() {
  await requireRole("carrier", "/dashboard/ture");
  const t = await getT();
  const [carrier, nearby, offers, trips] = await Promise.all([getCarrierProfile(), getNearbyRequests(), getMyOffers(), getEmptyTrips()]);

  // One list, three views: tours to offer on, offers waiting for an answer, agreed jobs
  const fresh = nearby.filter((r) => !r.my_offer_status);
  const sent = offers.filter((o) => o.status === "pending" || o.status === "rejected").sort((a, b) => Number(a.status !== "pending") - Number(b.status !== "pending"));
  const agreed = offers.filter((o) => o.status === "accepted");
  const tracked = inProgress(agreed);
  const delivered = justDelivered(agreed);
  // A vehicle standing still comes before the last confirmation
  const standing = tracked.some((o) => o.tracking?.problem);
  const confirmation = delivered && (
    <Delivered key={delivered.id} offer={delivered} reward={rewardFor(delivered, offers)} text={t("Posao je završen i korisnik je obaviješten. Lokacija se više ne dijeli.")} link={{ href: `/dashboard/ture/${delivered.request.id}`, label: t("Pogledaj posao") }} />
  );
  const today = new Date().toISOString().slice(0, 10);
  // The next agreed job is the likely start of an empty way home
  const nextJob = agreed.filter((o) => o.agreed_date && o.agreed_date >= today).sort((a, b) => a.agreed_date!.localeCompare(b.agreed_date!))[0];
  const home = carrier?.base_city ?? "";
  const start = nextJob?.request.dropoff_city ?? "";
  const area = carrier?.base_city && carrier.radius_km ? t("{city} i {n} km okolo", { city: carrier.base_city, n: carrier.radius_km }) : null;

  const tabs: { id: View; label: string; count: number; icon: LucideIcon }[] = [
    { id: "nove", label: t("Nove ture"), count: fresh.length, icon: MapIcon },
    { id: "povratak", label: t("Prazne vožnje"), count: trips.length, icon: Undo2 },
    { id: "ponude", label: t("Moje ponude"), count: sent.filter((o) => o.status === "pending").length, icon: MessageSquare },
    { id: "dogovoreno", label: t("Dogovoreno"), count: agreed.length, icon: CircleCheck },
    { id: "pracenje", label: t("Praćenje"), count: tracked.length, icon: Navigation },
  ];

  const freshPanel = (fresh.length ? (
      <RideGrid>
        {fresh.map((r) => (
          <li key={r.id}>
            <RideCard request={r} href={`/dashboard/ture/${r.id}`} />
          </li>
        ))}
      </RideGrid>
    ) : (
      <EmptyState
        icon={MapIcon}
        title={t("Nema novih tura u tvom krugu")}
        text={t(area ? "Čim neko objavi prevoz u tvom području, pojaviće se ovdje. Veći radijus donosi više tura." : "Postavi grad i radijus da bismo ti slali ture iz tvog kraja.")}
        action={{ href: "/pocetak/prevoznik?korak=3", label: t(area ? "Povećaj radijus" : "Postavi područje") }}
      />
    ));

  const tripsPanel = (
    <div className="flex flex-col gap-6">
      {/* A new key empties the form after a drive is saved */}
      <TripForm key={trips.map((trip) => trip.id).join()} today={today} from={start === home ? "" : start} to={home} />
      {trips.map((trip) => (
        <Trip key={trip.id} trip={trip} />
      ))}
    </div>
  );

  const sentPanel = (sent.length ? (
      <ul className="card flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
        {sent.map((o) => (
          <Row
            key={o.id}
            request={o.request}
            lead=""
            aside={
              <span className="flex items-center gap-3">
                <span className="font-semibold text-navy-950 tabular-nums">{t.km(o.price_km)}</span>
                <OfferBadge status={o.status} />
              </span>
            }
          />
        ))}
      </ul>
    ) : (
      <EmptyState icon={MessageSquare} title={t("Još nisi poslao ponudu")} text={t("Otvori turu iz svog kruga, upiši cijenu i pošalji ponudu. Ovdje pratiš odgovore.")} action={{ href: "/dashboard/ture", label: t("Pogledaj nove ture") }} />
    ));

  const agreedPanel = (agreed.length ? (
      <ul className="card flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
        {agreed.map((o) => (
          <Row
            key={o.id}
            request={o.request}
            lead={o.contact ? `${o.contact.name}${o.contact.phone ? `, ${o.contact.phone}` : ""}. ` : ""}
            aside={<span className="font-semibold text-navy-950 tabular-nums">{t.km(o.price_km)}</span>}
          />
        ))}
      </ul>
    ) : (
      <EmptyState icon={CircleCheck} title={t("Još nema dogovorenih poslova")} text={t("Kad korisnik prihvati tvoju ponudu, posao i njegov kontakt pojaviće se ovdje.")} />
    ));

  const trackingPanel = tracked.length || delivered ? (
    <div className="flex flex-col gap-5">
      {!standing && confirmation}
      {tracked.length > 0 && <p className="text-sm text-navy-500">{t("Na svakom poslu označi korak kad ga završiš. Korisnik dobije obavještenje i vidi gdje je roba.")}</p>}
      {tracked.map((o) => (
        <CarrierTracking key={o.id} offer={o} />
      ))}
      {standing && confirmation}
    </div>
  ) : (
    <EmptyState icon={Navigation} title={t("Nema poslova za praćenje")} text={t("Kad se dogovoriš sa korisnikom, posao se pojavi ovdje. Tu označavaš korake od polaska do istovara.")} />
  );

  return (
    <>
      <PageHeader
        title={t("Ture")}
        text={area ? t("Zahtjevi kojima je utovar ili istovar u krugu: {area}.", { area }) : undefined}
        action={
          <Link href="/pocetak/prevoznik?korak=3" className="text-sm font-medium text-navy-500 underline decoration-navy-200 underline-offset-4 hover:text-navy-950">
            {t("Promijeni područje")}
          </Link>
        }
      />

      <GlideTabs
        label={t("Prikaz")}
        param="prikaz"
        tabs={tabs.map((tab) => ({
          id: tab.id,
          href: tab.id === "nove" ? "/dashboard/ture" : `/dashboard/ture?prikaz=${tab.id}`,
          label: tab.label,
          count: tab.count,
          panel: { nove: freshPanel, povratak: tripsPanel, ponude: sentPanel, dogovoreno: agreedPanel, pracenje: trackingPanel }[tab.id],
        }))}
      />
    </>
  );
}
