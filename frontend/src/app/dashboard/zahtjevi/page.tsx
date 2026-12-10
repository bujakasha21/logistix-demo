import { Package } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { requireRole } from "@/lib/profile";
import { CATEGORIES, STATUS, formatDate, type TransportRequest } from "@/lib/requests";
import { apiFetch } from "@/lib/session";

export const metadata: Metadata = { title: "Moji zahtjevi" };

export default async function Page() {
  await requireRole("customer", "/dashboard/zahtjevi");
  const requests = await apiFetch<TransportRequest[]>("/requests/mine");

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
            <li key={request.id} className="rounded-lg bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-lg font-semibold text-navy-950">
                  {request.pickup_city} <span className="text-navy-300">→</span> {request.dropoff_city}
                </p>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS[request.status].className}`}>
                  {STATUS[request.status].label}
                </span>
              </div>
              <p className="mt-1 text-sm text-navy-500">
                {CATEGORIES[request.category]}, {formatDate(request.transport_date)}
              </p>
              <p className="mt-3 line-clamp-2 text-sm text-navy-700">{request.cargo}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
