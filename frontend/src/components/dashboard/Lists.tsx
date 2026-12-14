import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BadgeCheck, MapPin, type LucideIcon } from "lucide-react";
import type { CarrierCard } from "@/lib/dashboard";
import { CATEGORIES, formatRange, type TransportRequest } from "@/lib/requests";
import { VEHICLES } from "@/lib/vehicles";
import { Avatar } from "./Avatar";
import { formatNumber } from "@/lib/format";

export function Section({ title, count, action, children }: { title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card flex flex-col p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-navy-950">
          {title}
          {count !== undefined && (
            <span className="bg-navy-50 px-2.5 py-0.5 text-xs font-semibold text-navy-600 tabular-nums">{count}</span>
          )}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="bg-navy-50 px-5 py-10 text-center text-navy-500">{children}</p>;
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
    <ul className="-mx-2 flex flex-col divide-y divide-navy-100">
      {requests.map((r) => (
        <li key={r.id} className="relative flex items-center gap-4 rounded-xl px-2 py-3.5 hover:bg-navy-50">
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
    <ul className="-mx-2 flex flex-col divide-y divide-navy-100">
      {carriers.map((c) => (
        <li key={c.user_id} className="flex items-center gap-4 rounded-xl px-2 py-3.5 hover:bg-navy-50">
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

/** A figure card: what it is on top, the number big under it, like a bank dashboard */
const TONES = {
  hot: "bg-hot-50 text-hot-ink",
  blue: "bg-accent-50 text-accent-ink",
  green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  violet: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
};
export type Tone = keyof typeof TONES;

export function Stat({
  label,
  value,
  href,
  icon: Icon,
  featured,
  tone = "hot",
  note,
}: {
  label: string;
  value: number | string;
  href?: string;
  icon?: LucideIcon;
  featured?: boolean;
  /** Icon color: each figure its own, like a tracking board */
  tone?: Tone;
  /** One real fact under the number, e.g. "3 nove danas" */
  note?: string | null;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className={`text-sm font-medium ${featured ? "text-white/80" : "text-navy-600"}`}>{label}</p>
        {Icon && (
          <span className={`grid size-9 shrink-0 place-items-center ${featured ? "bg-hot text-on-hot" : TONES[tone]}`}>
            <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
          </span>
        )}
      </div>
      <p className={`mt-4 text-4xl font-semibold tabular-nums ${featured ? "text-white" : "text-navy-950"}`}>{value}</p>
      {note && <p className={`mt-1 text-xs font-medium ${featured ? "text-hot" : "text-navy-500"}`}>{note}</p>}
    </>
  );
  const box = featured ? "bg-deep p-5 text-white" : "card p-5";
  return href ? (
    <Link href={href} className={`${box} transition-colors ${featured ? "hover:bg-deep/90" : "hover:border-hot"}`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
