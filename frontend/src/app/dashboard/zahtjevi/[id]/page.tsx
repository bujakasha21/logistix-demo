import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CircleCheck, MessageSquare, Navigation, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/dashboard/PageHeader";
import { OfferCard } from "@/components/offers/OfferCard";
import { RouteMap } from "@/components/offers/RouteMap";
import { RequestBadge, RequestFacts, RequestHeader } from "@/components/offers/parts";
import { AuctionInfo } from "@/components/offers/Auction";
import { getRequestDetail, getRequestOffers } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { deliveredAt } from "@/lib/offers";
import { requireRole } from "@/lib/profile";
import { PROBLEMS } from "@/lib/roadside";
import { customerRoute } from "@/lib/route";
import { RequestActions } from "./RequestActions";

export const generateMetadata = pageTitle("Zahtjev");

const point = (lat: string | null, lng: string | null): [number, number] | null => (lat && lng ? [Number(lat), Number(lng)] : null);

export default async function Page({ params }: PageProps<"/dashboard/zahtjevi/[id]">) {
  const { id } = await params;
  await requireRole("customer", `/dashboard/zahtjevi/${id}`);
  const t = await getT();
  const request = await getRequestDetail(Number(id));
  if (!request.is_mine) notFound();
  const [offers, route] = await Promise.all([getRequestOffers(request.id), customerRoute(request)]);
  const canDecide = request.status === "open" || request.status === "has_offers";
  const accepted = offers.find((o) => o.status === "accepted");
  const delivered = accepted && deliveredAt(accepted);
  const problem = accepted?.tracking?.problem;

  return (
    <>
      <RequestHeader request={request} back={{ href: "/dashboard/zahtjevi", label: t("Moji zahtjevi") }} badge={<RequestBadge request={request} />} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="flex flex-col gap-6 lg:sticky lg:top-24">
          <div className="card p-3">
            <RouteMap from={point(request.pickup_lat, request.pickup_lng)} to={point(request.dropoff_lat, request.dropoff_lng)} route={route} />
          </div>
          <RequestFacts request={request} />
          <RequestActions id={request.id} status={request.status} pendingOffers={request.pending_offers} />
        </div>
        <section className="flex flex-col gap-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-navy-950">
            {t(accepted ? "Izabrani prevoznik" : "Ponude")}
            {!accepted && <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-navy-600 tabular-nums">{offers.length}</span>}
          </h2>
          {accepted && !delivered && (
            <Link href="/dashboard/pracenje" className="card flex items-center gap-3 p-4 text-sm font-medium text-navy-800 hover:border-navy-300">
              {problem ? <TriangleAlert className="size-5 text-hot-ink" aria-hidden /> : <Navigation className="size-5 text-accent-ink" aria-hidden />}
              <span className="flex-1">{problem ? t("{problem}, prevoz stoji. Pogledaj detalje", { problem: t(PROBLEMS[problem.kind]) }) : t("Prati prevoz: koraci i vozilo na mapi")}</span>
              <ArrowRight className="size-4 text-navy-400" aria-hidden />
            </Link>
          )}
          {delivered && (
            <p className="card flex items-center gap-3 p-4 text-sm font-medium text-navy-800">
              <CircleCheck className="size-6 text-accent-ink" aria-hidden />
              {t("Roba je istovarena, {time}", { time: t.dayTime(delivered) })}
            </p>
          )}
          {request.auction_ends_at && !accepted && (
            <div className="card p-5">
              <AuctionInfo endsAt={request.auction_ends_at} lowest={offers.filter((o) => o.status === "pending").reduce<number | null>((min, o) => (min === null || o.price_km < min ? o.price_km : min), null)} start={request.budget_km} />
              <p className="pt-4 text-sm text-navy-600">{t("Ponude su poredane od najniže. Možeš izabrati bilo koju, i prije kraja licitacije.")}</p>
            </div>
          )}
          {offers.length ? (
            // After agreeing, the chosen offer comes first
            [...offers]
              .sort((a, b) => Number(b.status === "accepted") - Number(a.status === "accepted"))
              .map((offer) => <OfferCard key={offer.id} offer={offer} canDecide={canDecide} />)
          ) : (
            <EmptyState
              icon={MessageSquare}
              title={t("Još nema ponuda")}
              text={
                canDecide
                  ? t("Prevoznici čiji krug obuhvata utovar ili istovar vide tvoj zahtjev. Kad pošalju cijenu, pojaviće se ovdje.")
                  : t(request.status === "expired" ? "Zahtjev je istekao prije nego što je stigla ponuda." : "Zahtjev je otkazan prije nego što je stigla ponuda.")
              }
            />
          )}
        </section>
      </div>
    </>
  );
}
