import { Package } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { RequestBadge, RequestThumb, Route } from "@/components/offers/parts";
import { getMyRequests } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { requireRole } from "@/lib/profile";
import { CATEGORIES } from "@/lib/requests";

export const generateMetadata = pageTitle("Moji zahtjevi");

export default async function Page() {
  await requireRole("customer", "/dashboard/zahtjevi");
  const t = await getT();
  const requests = await getMyRequests();

  return (
    <>
      <PageHeader
        title={t("Moji zahtjevi")}
        action={requests.length > 0 && <ButtonLink href="/dashboard/zahtjevi/novi">+ {t("Novi zahtjev")}</ButtonLink>}
      />
      {requests.length === 0 ? (
        <EmptyState
          icon={Package}
          title={t("Još nemaš zahtjeva")}
          text={t("Opiši šta treba prevesti, odakle i kada. Prevoznici iz tog područja će ti poslati ponude.")}
          action={{ href: "/dashboard/zahtjevi/novi", label: t("Objavi prvi zahtjev") }}
        />
      ) : (
        <ul className="grid gap-3">
          {requests.map((request) => (
            <li key={request.id} className="card relative flex gap-4 p-5 hover:border-accent-300">
              <Link href={`/dashboard/zahtjevi/${request.id}`} className="absolute inset-0" aria-label={t("{from} do {to}", { from: request.pickup_city, to: request.dropoff_city })} />
              <RequestThumb request={request} className="size-20" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Route request={request} className="text-lg font-semibold text-navy-950" />
                  <span className="flex items-center gap-2">
                    {request.pending_offers > 0 && (
                      <span className="rounded-full bg-signal px-2.5 py-1 text-xs font-semibold text-on-hot">
                        {t(request.pending_offers === 1 ? "{n} nova ponuda" : "{n} nove ponude", { n: request.pending_offers })}
                      </span>
                    )}
                    <RequestBadge request={request} />
                  </span>
                </div>
                <p className="mt-1 text-sm text-navy-500">
                  {t(CATEGORIES[request.category])}, {t.range(request.transport_date, request.transport_date_to)}
                </p>
                <p className="mt-3 line-clamp-2 text-sm text-navy-700">{request.cargo}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
