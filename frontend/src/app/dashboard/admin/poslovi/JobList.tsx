import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge, PrivateTag } from "@/components/offers/parts";
import type { AdminJob } from "@/lib/admin";
import { plural } from "@/lib/format";
import { formatKm } from "@/lib/offers";
import { CATEGORIES, STATUS, formatDate, formatRange } from "@/lib/requests";

const person = "font-medium text-navy-800 hover:underline";

/** Requests as the admin sees them: both sides, the status and the agreed price */
export function JobList({ jobs }: { jobs: AdminJob[] }) {
  return (
    <ul className="flex flex-col divide-y divide-navy-100">
      {jobs.map((j) => (
        <li key={j.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:gap-6">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-navy-950">
              {j.pickup_city}
              <ArrowRight className="size-4 text-accent-ink" aria-label="do" />
              {j.dropoff_city}
              <Badge className={STATUS[j.status].className}>{STATUS[j.status].label}</Badge>
              {j.private && <PrivateTag />}
            </p>
            <p className="mt-0.5 line-clamp-2 text-sm text-navy-500">
              {CATEGORIES[j.category]}: {j.cargo}
            </p>
            <p className="mt-1 text-sm text-navy-500">
              Korisnik{" "}
              <Link href={`/dashboard/admin/korisnici?q=${encodeURIComponent(j.customer_email ?? j.customer_name ?? "")}`} className={person}>
                {j.customer_name || "Bez imena"}
              </Link>
              {j.carrier_id && (
                <>
                  , prevoznik{" "}
                  <Link href={`/dashboard/admin/korisnici?q=${encodeURIComponent(j.carrier_id)}`} className={person}>
                    {j.carrier_name}
                  </Link>
                </>
              )}
            </p>
          </div>
          <div className="shrink-0 text-sm sm:text-right">
            {j.price_km !== null ? (
              <p className="text-lg font-semibold text-navy-950 tabular-nums">{formatKm(j.price_km)}</p>
            ) : (
              <p className="font-medium text-navy-800">{j.offers ? `${j.offers} ${plural(j.offers, "ponuda", "ponude", "ponuda")}` : "Bez ponuda"}</p>
            )}
            <p className="text-navy-600 tabular-nums">{j.agreed_date ? formatDate(j.agreed_date) : formatRange(j.transport_date, j.transport_date_to)}</p>
            <p className="text-xs text-navy-400">Objavljen {formatDate(j.created_at)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
