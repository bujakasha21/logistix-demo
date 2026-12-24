import Link from "next/link";
import { CalendarX2 } from "lucide-react";
import { useT } from "#i18n";
import { OfferPanel } from "@/components/offers/OfferPanel";
import { ReportButton } from "@/components/reports/ReportButton";
import { RouteMap } from "@/components/offers/RouteMap";
import { TripCalc } from "@/components/offers/TripCalc";
import { OfferBadge, RequestFacts, RequestHeader } from "@/components/offers/parts";
import { getCarrierProfile, getVehicles } from "@/lib/carrier";
import { getFuelPrices, getRequestDetail, getReturnTrips, type ReturnTrip } from "@/lib/dashboard";
import { distanceKm } from "@/lib/geo";
import { msg } from "@/lib/i18n/core";
import { getT, pageTitle } from "@/lib/i18n/server";
import { drivingRoute } from "@/lib/route";
import { requireRole } from "@/lib/profile";

export const generateMetadata = pageTitle("Tura");

const point = (lat: string | null, lng: string | null): [number, number] | null => (lat && lng ? [Number(lat), Number(lng)] : null);

export default async function Page({ params }: PageProps<"/dashboard/ture/[id]">) {
  const { id } = await params;
  await requireRole("carrier", `/dashboard/ture/${id}`);
  const t = await getT();
  const [request, vehicles, carrier, fuel, returns] = await Promise.all([
    getRequestDetail(Number(id)),
    getVehicles(),
    getCarrierProfile(),
    getFuelPrices().catch(() => null),
    getReturnTrips(Number(id)).catch(() => [] as ReturnTrip[]),
  ]);
  const open = request.status === "open" || request.status === "has_offers";
  const base = point(carrier?.base_lat != null ? String(carrier.base_lat) : null, carrier?.base_lng != null ? String(carrier.base_lng) : null);
  const from = point(request.pickup_lat, request.pickup_lng);
  const to = point(request.dropoff_lat, request.dropoff_lng);
  const route = from && to ? await drivingRoute(from, to, base) : null;
  const diesel = fuel?.prices.diesel ? { price: Number(fuel.prices.diesel), day: t.date(fuel.day) } : null;
  const marketPrice =
    request.market_price_per_km && from && to ? Math.round((Number(request.market_price_per_km) * distanceKm(from, to)) / 10) * 10 : null;
  const offerPrice = request.my_offer && request.my_offer.status !== "withdrawn" ? request.my_offer.price_km : null;

  return (
    <>
      <RequestHeader
        request={request}
        back={{ href: request.my_offer ? "/dashboard/ture?prikaz=ponude" : "/dashboard/ture", label: t("Sve ture") }}
        badge={request.my_offer && request.my_offer.status !== "withdrawn" && <OfferBadge status={request.my_offer.status} />}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:items-start">
        <div className="flex flex-col gap-6">
          {request.clashing_jobs > 0 && open && (
            <p className="flex items-start gap-3 rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-navy-800">
              <CalendarX2 className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden />
              <span>
                {t("Ovih dana već imaš {n} {jobs}.", { n: request.clashing_jobs, jobs: t.n(request.clashing_jobs, "dogovoren posao", "dogovorena posla", "dogovorenih poslova") })}{" "}
                <Link href="/dashboard/ture?prikaz=dogovoreno" className="font-medium underline underline-offset-2">
                  {t("Pogledaj raspored")}
                </Link>
              </span>
            </p>
          )}
          <div className="card flex flex-col gap-3 p-3">
            <RouteMap from={from} to={to} base={base} radiusKm={carrier?.radius_km} route={route} />
            <ul className="flex flex-wrap gap-x-5 gap-y-1 px-2 pb-1 text-xs text-navy-500">
              <li className="flex items-center gap-2">
                <span className="h-0.5 w-5 bg-navy-900 dark:bg-navy-950" aria-hidden />
                {t(route ? "Tura, putem" : "Tura, zračna linija")}
              </li>
              {route?.toPickup && (
                <li className="flex items-center gap-2">
                  <span className="w-5 border-t-2 border-dashed border-navy-400" aria-hidden />
                  {t("Do utovara i nazad u bazu")}
                </li>
              )}
              <li className="ml-auto">{t("Ruta: OpenStreetMap / OSRM")}</li>
            </ul>
          </div>
          {route ? (
            <TripCalc
              tour={route.tour}
              toPickup={route.toPickup}
              back={route.back}
              vehicles={vehicles}
              diesel={diesel}
              offerPrice={offerPrice}
              marketPrice={marketPrice}
              marketSamples={request.market_samples}
            />
          ) : (
            from && to && <p className="text-sm text-navy-500">{t("Ruta putem trenutno nije dostupna. Zračnom linijom: {n} km.", { n: t.number(Math.round(distanceKm(from, to))) })}</p>
          )}
          <RequestFacts
            request={request}
            extra={[
              [msg("Od tebe"), request.distance_km !== null ? `${request.distance_km} km` : t("Nepoznato")],
              // Only while the customer is still choosing
              ...(open ? [[msg("Ponude"), request.pending_offers ? t("{n} na čekanju", { n: request.pending_offers }) : t("Još nijedna")] as [string, string]] : []),
            ]}
          />
          <p className="px-1 text-sm text-navy-500">
            {t("Naručilac:")} <span className="font-medium text-navy-800">{request.customer_name}</span>. {t("Telefon i e-mail vidiš kad prihvati tvoju ponudu.")}
          </p>
          <ReportButton target="request" id={request.id} label={t("Prijavi zahtjev")} />
          {returns.length > 0 && <ReturnTrips trips={returns} />}
        </div>
        <div className="lg:sticky lg:top-24">
          <OfferPanel requestId={request.id} open={open} offer={request.my_offer} vehicles={vehicles} customerName={request.customer_name}
            auction={request.auction_ends_at ? { endsAt: request.auction_ends_at, lowest: request.lowest_price_km, start: request.budget_km } : null}
          />
        </div>
      </div>
    </>
  );
}

/** Open tours that start near this one's dropoff and end inside the carrier's area */
function ReturnTrips({ trips }: { trips: ReturnTrip[] }) {
  const t = useT();
  return (
    <section className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="povratne">
      <div className="flex flex-col gap-1">
        <h2 id="povratne" className="text-lg font-semibold text-navy-950">
          {t("Ne vraćaj se prazan")}
        </h2>
        <p className="text-sm text-navy-500">{t("Ture koje kreću blizu istovara i završavaju u tvom krugu.")}</p>
      </div>
      <ul className="-mx-2 flex flex-col divide-y divide-navy-100">
        {trips.map((trip) => (
          <li key={trip.id} className="relative flex items-center justify-between gap-4 row px-2 py-3">
            <div className="flex flex-col">
              <Link href={`/dashboard/ture/${trip.id}`} className="font-semibold text-navy-950 after:absolute after:inset-0">
                {trip.pickup_city} → {trip.dropoff_city}
              </Link>
              <span className="text-xs text-navy-500">
                {t("{a} km od istovara, {b} km od tvoje baze", { a: trip.from_dropoff_km, b: trip.to_base_km })}
              </span>
            </div>
            <span className="shrink-0 text-sm text-navy-600 tabular-nums">{t.date(trip.transport_date)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
