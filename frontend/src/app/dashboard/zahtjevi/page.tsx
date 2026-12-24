import { Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { RequestBadge, RequestThumb, Route } from "@/components/offers/parts";
import { getMyRequests } from "@/lib/dashboard";
import { requireRole } from "@/lib/profile";
import { CATEGORIES, formatRange } from "@/lib/requests";

export const metadata: Metadata = { title: "Moji zahtjevi" };

export default async function Page() {
  await requireRole("customer", "/dashboard/zahtjevi");
  const requests = await getMyRequests();

  return (
    <>
      <PageHeader
        title="Moji zahtjevi"
        action={requests.length > 0 && <ButtonLink href="/dashboard/zahtjevi/novi">+ Novi zahtjev</ButtonLink>}
      />
      {requests.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Još nemaš zahtjeva"
          text="Opiši šta treba prevesti, odakle i kada. Prevoznici iz tog područja će ti poslati ponude."
          action={{ href: "/dashboard/zahtjevi/novi", label: "Objavi prvi zahtjev" }}
        />
      ) : (
        <ul className="grid gap-3">
          {requests.map((request) => (
            <li key={request.id} className="card relative flex gap-4 p-5 hover:border-accent-300">
              <Link href={`/dashboard/zahtjevi/${request.id}`} className="absolute inset-0" aria-label={`${request.pickup_city} do ${request.dropoff_city}`} />
              <RequestThumb request={request} className="size-20" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Route request={request} className="text-lg font-semibold text-navy-950" />
                  <span className="flex items-center gap-2">
                    {request.pending_offers > 0 && (
                      <span className="rounded-full bg-signal px-2.5 py-1 text-xs font-semibold text-on-hot">
                        {request.pending_offers} {request.pending_offers === 1 ? "nova ponuda" : "nove ponude"}
                      </span>
                    )}
                    <RequestBadge request={request} />
                  </span>
                </div>
                <p className="mt-1 text-sm text-navy-500">
                  {CATEGORIES[request.category]}, {formatRange(request.transport_date, request.transport_date_to)}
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
