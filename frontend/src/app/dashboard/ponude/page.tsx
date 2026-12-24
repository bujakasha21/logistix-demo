import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/dashboard/Avatar";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { OfferBadge, Route } from "@/components/offers/parts";
import { getMyOffers } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { requireProfile } from "@/lib/profile";

export const generateMetadata = pageTitle("Ponude");

export default async function Page() {
  const { profile } = await requireProfile("/dashboard/ponude");
  // Carriers follow their offers under Ture
  if (profile.role === "carrier") redirect("/dashboard/ture?prikaz=ponude");
  const t = await getT();
  const offers = await getMyOffers();
  const waiting = offers.filter((o) => o.status === "pending").length;

  return (
    <>
      <PageHeader title={t("Ponude")} text={offers.length ? t(waiting === 1 ? "{n} čeka tvoj odgovor." : "{n} čekaju tvoj odgovor.", { n: waiting }) : undefined} />
      {offers.length ? (
        <ul className="card flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
          {[...offers]
            .sort((a, b) => Number(a.status !== "pending") - Number(b.status !== "pending"))
            .map((o) => (
              <li key={o.id} className="relative flex items-center gap-4 row px-3 py-4">
                <Link href={`/dashboard/zahtjevi/${o.request.id}`} className="absolute inset-0" aria-label={t("Ponuda od {name}", { name: o.carrier.display_name })} />
                <Avatar name={o.carrier.display_name} image={o.carrier.avatar_url} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-navy-950">{o.carrier.display_name}</p>
                  <Route request={o.request} className="text-sm text-navy-500" />
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-semibold text-navy-950 tabular-nums">{t.km(o.price_km)}</span>
                  <OfferBadge status={o.status} />
                </div>
              </li>
            ))}
        </ul>
      ) : (
        <EmptyState icon={MessageSquare} title={t("Još nema ponuda")} text={t("Kad prevoznik pošalje ponudu na tvoj zahtjev, pojaviće se ovdje.")} action={{ href: "/dashboard/zahtjevi/novi", label: t("Objavi zahtjev") }} />
      )}
    </>
  );
}
