import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Building2, CalendarDays, HandHelping, Layers, Lock, Mail, MessageSquare, Navigation, Package, Phone, Wallet, Weight, type LucideIcon } from "lucide-react";
import { labelClass } from "@/components/ui";
import { OFFER_STATUS, type Contact, type OfferStatus } from "@/lib/offers";
import { CATEGORIES, SIZES, STATUS, floorText, formatRange, type TransportRequest } from "@/lib/requests";
import { VEHICLES, VEHICLE_ICONS } from "@/lib/vehicles";
import { formatNumber } from "@/lib/format";
import type { Vehicle } from "@/lib/carrier";

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center px-3 py-1 text-xs font-semibold ${className}`}>{children}</span>;
}

export const OfferBadge = ({ status }: { status: OfferStatus }) => <Badge className={OFFER_STATUS[status].className}>{OFFER_STATUS[status].label}</Badge>;

export const RequestBadge = ({ request }: { request: TransportRequest }) => (
  <Badge className={STATUS[request.status].className}>{STATUS[request.status].label}</Badge>
);

/** A request sent from a carrier's profile: only that carrier sees it */
export function PrivateTag() {
  return (
    <span className="inline-flex items-center gap-1 bg-hot-50 px-2 py-0.5 text-xs font-semibold text-hot-ink" title="Vidi ga samo jedan prevoznik">
      <Lock className="size-3" aria-hidden />
      Privatni
    </span>
  );
}

export function Route({ request, className = "" }: { request: TransportRequest; className?: string }) {
  return (
    <span className={`flex flex-wrap items-center gap-x-2 ${className}`}>
      {request.pickup_city}
      <ArrowRight className="size-[0.8em] text-accent-ink" aria-label="do" />
      {request.dropoff_city}
      {request.target_carrier_id && <PrivateTag />}
    </span>
  );
}

/** Title block of a request detail page, with a link back to the list */
export function RequestHeader({ request, back, badge }: { request: TransportRequest; back: { href: string; label: string }; badge?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      <Link href={back.href} className="flex items-center gap-1.5 self-start text-sm font-medium text-navy-500 hover:text-navy-950">
        <ArrowLeft className="size-4" aria-hidden />
        {back.label}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">
          <Route request={request} />
        </h1>
        {badge}
      </div>
    </div>
  );
}

/** Each fact gets an icon, so the tiles read at a glance */
const FACT_ICONS: Record<string, LucideIcon> = {
  Datum: CalendarDays,
  Vrsta: Package,
  "Od tebe": Navigation,
  Ponude: MessageSquare,
  Količina: Layers,
  Težina: Weight,
  Budžet: Wallet,
  Utovar: Building2,
  Istovar: Building2,
  Nošenje: HandHelping,
};

/** Key facts of a request: a card of icon tiles, then what is moved and the photos */
export function RequestFacts({ request, extra = [] }: { request: TransportRequest; extra?: [string, ReactNode][] }) {
  const rows: [string, ReactNode][] = [
    ["Datum", formatRange(request.transport_date, request.transport_date_to)],
    ["Vrsta", CATEGORIES[request.category]],
    ...extra,
  ];
  // Optional details, only those the customer gave
  const details: [string, ReactNode][] = (
    [
      ["Količina", request.size && SIZES[request.size]],
      ["Težina", request.weight_kg && `oko ${formatNumber(request.weight_kg)} kg`],
      ["Budžet", request.budget_km && `do ${formatNumber(request.budget_km)} KM`],
      ["Utovar", floorText(request.pickup_floor, request.pickup_elevator)],
      ["Istovar", floorText(request.dropoff_floor, request.dropoff_elevator)],
      ["Nošenje", request.needs_help && "Treba pomoć oko nošenja"],
    ] as [string, ReactNode][]
  ).filter(([, value]) => value);
  rows.push(...details);
  return (
    <section className="card flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="detalji">
      <h2 id="detalji" className="text-lg font-semibold text-navy-950">
        Detalji prevoza
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {rows.map(([label, value]) => {
          const Icon = FACT_ICONS[label] ?? Package;
          return (
            <div key={label} className="flex items-start gap-3 border border-navy-100 p-3.5">
              <span className="grid size-9 shrink-0 place-items-center bg-hot-50 text-hot-ink">
                <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-navy-500">{label}</dt>
                <dd className="mt-0.5 font-semibold text-navy-950 tabular-nums">{value}</dd>
              </div>
            </div>
          );
        })}
      </dl>
      <div>
        <p className={labelClass}>Šta se prevozi</p>
        <p className="mt-1 whitespace-pre-line text-navy-900">{request.cargo}</p>
      </div>
      {request.photos?.length > 0 && (
        <div>
          <p className={labelClass}>Fotografije</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {request.photos.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className="block size-28 overflow-hidden rounded-xl bg-navy-50 hover:opacity-90">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Fotografija tereta ${i + 1}`} className="size-full object-cover" />
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function VehicleLine({ vehicle }: { vehicle: Vehicle }) {
  const Icon = VEHICLE_ICONS[vehicle.type];
  return (
    <span className="flex items-center gap-3">
      {vehicle.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={vehicle.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-navy-50">{Icon && <Icon className="size-5 text-navy-400" strokeWidth={1.5} aria-hidden />}</span>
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
    <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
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
