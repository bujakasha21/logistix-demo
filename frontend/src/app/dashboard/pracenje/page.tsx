import { redirect } from "next/navigation";
import { Navigation } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { Delivered } from "@/components/offers/Delivered";
import { CustomerTracking, RefreshWhile } from "@/components/offers/Tracking";
import { getMyOffers } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { anyOnRoad, inProgress, justDelivered } from "@/lib/offers";
import { requireProfile } from "@/lib/profile";
import { customerRoute } from "@/lib/route";
import { rewardFor } from "@/lib/xp";

export const generateMetadata = pageTitle("Praćenje");

/** The customer's agreed jobs until delivery: where the goods are and which step is done */
export default async function Page() {
  const { profile } = await requireProfile("/dashboard/pracenje");
  // Carriers mark the steps under Ture
  if (profile.role === "carrier") redirect("/dashboard/ture?prikaz=pracenje");
  const t = await getT();
  const offers = await getMyOffers();
  const jobs = await Promise.all(inProgress(offers).map(async (offer) => ({ offer, route: await customerRoute(offer.request) })));
  const delivered = justDelivered(offers);
  // A vehicle standing still comes before the last confirmation
  const standing = jobs.some(({ offer }) => offer.tracking?.problem);
  const confirmation = delivered && (
    <Delivered key={delivered.id} offer={delivered} reward={rewardFor(delivered, offers)} text={t("Prevoznik je potvrdio istovar. Ako nešto nije u redu, javi mu se u razgovoru.")} link={{ href: `/dashboard/poruke/${delivered.id}`, label: t("Otvori razgovor") }} />
  );

  return (
    <>
      <PageHeader title={t("Praćenje")} text={jobs.length ? t("Prevoznik označava svaki korak, a ako dijeli lokaciju, vidiš vozilo na mapi.") : undefined} />
      <RefreshWhile active={anyOnRoad(offers)} />
      {jobs.length || delivered ? (
        <div className="flex flex-col gap-6">
          {!standing && confirmation}
          {jobs.map(({ offer, route }) => (
            <CustomerTracking key={offer.id} offer={offer} route={route} />
          ))}
          {standing && confirmation}
        </div>
      ) : (
        <EmptyState icon={Navigation} title={t("Nema prevoza u toku")} text={t("Kad se dogovoriš sa prevoznikom, ovdje pratiš prevoz od polaska do istovara.")} action={{ href: "/dashboard/zahtjevi", label: t("Moji zahtjevi") }} />
      )}
    </>
  );
}
