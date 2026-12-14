import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { EmptyState } from "@/components/dashboard/PageHeader";
import { OfferCard } from "@/components/offers/OfferCard";
import { RouteMap } from "@/components/offers/RouteMap";
import { RequestBadge, RequestFacts, RequestHeader } from "@/components/offers/parts";
import { getRequestDetail, getRequestOffers } from "@/lib/dashboard";
import { requireRole } from "@/lib/profile";
import { RequestActions } from "./RequestActions";

export const metadata: Metadata = { title: "Zahtjev" };

const point = (lat: string | null, lng: string | null): [number, number] | null => (lat && lng ? [Number(lat), Number(lng)] : null);

export default async function Page({ params }: PageProps<"/dashboard/zahtjevi/[id]">) {
  const { id } = await params;
  await requireRole("customer", `/dashboard/zahtjevi/${id}`);
  const request = await getRequestDetail(Number(id));
  if (!request.is_mine) notFound();
  const offers = await getRequestOffers(request.id);
  const canDecide = request.status === "open" || request.status === "has_offers";
  const accepted = offers.find((o) => o.status === "accepted");

  return (
    <>
      <RequestHeader request={request} back={{ href: "/dashboard/zahtjevi", label: "Moji zahtjevi" }} badge={<RequestBadge request={request} />} />
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div className="flex flex-col gap-8 lg:sticky lg:top-24">
          <RouteMap from={point(request.pickup_lat, request.pickup_lng)} to={point(request.dropoff_lat, request.dropoff_lng)} />
          <RequestFacts request={request} />
          <RequestActions id={request.id} status={request.status} pendingOffers={request.pending_offers} />
        </div>
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-navy-950">
            {accepted ? "Izabrani prevoznik" : "Ponude"}
            {!accepted && <span className="ml-2 font-medium text-navy-300 tabular-nums">{offers.length}</span>}
          </h2>
          {offers.length ? (
            // After agreeing, the chosen offer comes first
            [...offers]
              .sort((a, b) => Number(b.status === "accepted") - Number(a.status === "accepted"))
              .map((offer) => <OfferCard key={offer.id} offer={offer} canDecide={canDecide} />)
          ) : (
            <EmptyState
              icon={MessageSquare}
              title="Još nema ponuda"
              text={
                canDecide
                  ? "Prevoznici čiji krug obuhvata utovar ili istovar vide tvoj zahtjev. Kad pošalju cijenu, pojaviće se ovdje."
                  : `Zahtjev je ${request.status === "expired" ? "istekao" : "otkazan"} prije nego što je stigla ponuda.`
              }
            />
          )}
        </section>
      </div>
    </>
  );
}
