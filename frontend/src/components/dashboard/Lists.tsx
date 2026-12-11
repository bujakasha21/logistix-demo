import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BadgeCheck, MapPin } from "lucide-react";
import type { CarrierCard } from "@/lib/dashboard";
import { CATEGORIES, formatRange, type TransportRequest } from "@/lib/requests";
import { VEHICLES } from "@/lib/vehicles";
import { Avatar } from "./Avatar";
import { formatNumber } from "@/lib/format";

export function Section({ title, count, action, children }: { title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-bold text-navy-950">
          {title}
          {count !== undefined && <span className="ml-2 font-medium text-navy-300 tabular-nums">{count}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-navy-50 px-5 py-10 text-navy-500">{children}</p>;
}

export function RequestList({
  requests,
  href,
}: {
  requests: (TransportRequest & { distance_km?: number })[];
  /** Makes each row a link, e.g. to the tour detail */
  href?: (id: number) => string;
}) {
  return (
    <ul className="flex flex-col">
      {requests.map((r) => (
        <li key={r.id} className="relative -mx-3 flex items-center gap-4 px-3 py-3.5 hover:bg-navy-50">
          {href && (
            <Link href={href(r.id)} className="absolute inset-0" aria-label={`${r.pickup_city} do ${r.dropoff_city}`} />
          )}
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 font-semibold text-navy-950">
              {r.pickup_city}
              <ArrowRight className="size-4 text-accent-ink" aria-label="do" />
              {r.dropoff_city}
            </p>
            <p className="mt-0.5 truncate text-sm text-navy-500">
              {r.distance_km !== undefined && <span className="font-medium text-accent-ink">{r.distance_km} km od tebe, </span>}
              {r.cargo}
            </p>
          </div>
          <div className="shrink-0 text-right text-sm">
            <p className="font-medium text-navy-800 tabular-nums">{formatRange(r.transport_date, r.transport_date_to)}</p>
            <p className="text-navy-400">{CATEGORIES[r.category]}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CarrierList({ carriers }: { carriers: CarrierCard[] }) {
  return (
    <ul className="flex flex-col">
      {carriers.map((c) => (
        <li key={c.user_id} className="-mx-3 flex items-center gap-4 rounded-lg px-3 py-3.5 hover:bg-navy-50">
          <Avatar name={c.display_name} image={c.avatar_url} size={44} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-semibold text-navy-950">
              <span className="truncate">{c.display_name}</span>
              {c.company_verified && <BadgeCheck className="size-4 shrink-0 text-accent-ink" aria-label="Potvrđena firma" />}
            </p>
            <p className="truncate text-sm text-navy-500">
              {[...new Set(c.vehicles)].map((v) => VEHICLES[v] ?? v).join(", ") || "Bez vozila"}
              {c.max_payload_kg ? `, do ${formatNumber(c.max_payload_kg)} kg` : ""}
            </p>
          </div>
          {c.base_city && (
            <p className="flex shrink-0 items-center gap-1 text-sm text-navy-500">
              <MapPin className="size-4 text-navy-300" strokeWidth={1.75} aria-hidden />
              {c.base_city}
              {c.radius_km ? <span className="text-navy-300">+{c.radius_km} km</span> : null}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Stat({ label, value, href }: { label: string; value: number | string; href?: string }) {
  const body = (
    <>
      <p className="text-4xl font-bold text-navy-950 tabular-nums">{value}</p>
      <p className="mt-1 text-sm text-navy-500">{label}</p>
    </>
  );
  return href ? (
    <Link href={href} className="rounded-lg border border-transparent bg-navy-50 p-5 hover:border-accent-500/60">
      {body}
    </Link>
  ) : (
    <div className="rounded-lg bg-navy-50 p-5">{body}</div>
  );
}
