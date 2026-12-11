import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Mail, Phone } from "lucide-react";
import { labelClass } from "@/components/ui";
import { OFFER_STATUS, type Contact, type OfferStatus } from "@/lib/offers";
import { CATEGORIES, STATUS, formatRange, type TransportRequest } from "@/lib/requests";
import { VEHICLES, VEHICLE_ICONS } from "@/lib/vehicles";
import { formatNumber } from "@/lib/format";
import type { Vehicle } from "@/lib/carrier";

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center px-2.5 py-1 text-xs font-semibold ${className}`}>{children}</span>;
}

export const OfferBadge = ({ status }: { status: OfferStatus }) => <Badge className={OFFER_STATUS[status].className}>{OFFER_STATUS[status].label}</Badge>;

export const RequestBadge = ({ request }: { request: TransportRequest }) => (
  <Badge className={STATUS[request.status].className}>{STATUS[request.status].label}</Badge>
);

export function Route({ request, className = "" }: { request: TransportRequest; className?: string }) {
  return (
    <span className={`flex flex-wrap items-center gap-x-2 ${className}`}>
      {request.pickup_city}
      <ArrowRight className="size-[0.8em] text-accent-ink" aria-label="do" />
      {request.dropoff_city}
    </span>
  );
}

/** Title block of a request detail page, with a link back to the list */
export function RequestHeader({ request, back, badge }: { request: TransportRequest; back: { href: string; label: string }; badge?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4">
      <Link href={back.href} className="flex items-center gap-1.5 self-start text-sm font-medium text-navy-500 hover:text-navy-950">
        <ArrowLeft className="size-4" aria-hidden />
        {back.label}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-navy-950 sm:text-4xl">
          <Route request={request} />
        </h1>
        {badge}
      </div>
    </div>
  );
}

/** Key facts of a request as a definition list */
export function RequestFacts({ request, extra = [] }: { request: TransportRequest; extra?: [string, ReactNode][] }) {
  const rows: [string, ReactNode][] = [
    ["Datum", formatRange(request.transport_date, request.transport_date_to)],
    ["Vrsta", CATEGORIES[request.category]],
    ...extra,
  ];
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className={labelClass}>{label}</dt>
            <dd className="mt-1 font-semibold text-navy-950 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className={labelClass}>Šta se prevozi</p>
        <p className="mt-1 whitespace-pre-line text-navy-800">{request.cargo}</p>
      </div>
    </div>
  );
}

export function VehicleLine({ vehicle }: { vehicle: Vehicle }) {
  const Icon = VEHICLE_ICONS[vehicle.type];
  return (
    <span className="flex items-center gap-3">
      {vehicle.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={vehicle.image} alt="" className="size-10 shrink-0 object-cover" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center bg-navy-50">{Icon && <Icon className="size-5 text-navy-400" strokeWidth={1.5} aria-hidden />}</span>
      )}
      <span className="min-w-0 text-sm">
        <span className="block truncate font-semibold text-navy-950">{vehicle.name || VEHICLES[vehicle.type]}</span>
        <span className="block truncate text-navy-500">
          {VEHICLES[vehicle.type]}, {formatNumber(vehicle.payload_kg)} kg{vehicle.has_lift ? ", rampa" : ""}
        </span>
      </span>
    </span>
  );
}

/** The other side's details after an accepted offer */
export function ContactCard({ title, contact }: { title: string; contact: Contact }) {
  return (
    <div className="flex flex-col gap-3 border border-emerald-200 bg-emerald-50/60 p-5">
      <p className="text-sm font-semibold text-emerald-800">{title}</p>
      <p className="text-lg font-semibold text-navy-950">{contact.name}</p>
      <div className="flex flex-col gap-2 text-sm">
        {contact.phone && (
          <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 font-medium text-navy-900 hover:text-accent-ink">
            <Phone className="size-4 text-emerald-700" aria-hidden />
            {contact.phone}
          </a>
        )}
        <a href={`mailto:${contact.email}`} className="flex items-center gap-2 font-medium text-navy-900 hover:text-accent-ink">
          <Mail className="size-4 text-emerald-700" aria-hidden />
          {contact.email}
        </a>
      </div>
    </div>
  );
}
