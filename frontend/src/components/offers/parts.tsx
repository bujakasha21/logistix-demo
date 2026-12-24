import type { ReactNode } from "react";
import { ArrowRight, Building2, CalendarDays, HandHelping, Layers, Lock, Mail, MessageSquare, Navigation, Package, Phone, Wallet, Weight, type LucideIcon } from "lucide-react";
import { useT } from "#i18n";
import { BackLink } from "@/components/dashboard/BackLink";
import { labelClass } from "@/components/ui";
import { msg } from "@/lib/i18n/core";
import { OFFER_STATUS, type Contact, type OfferStatus } from "@/lib/offers";
import { CATEGORIES, CATEGORY_ICONS, SIZES, STATUS, floorText, type TransportRequest } from "@/lib/requests";
import { VEHICLES, VEHICLE_ICONS, payloadClass } from "@/lib/vehicles";
import type { Vehicle } from "@/lib/carrier";

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold ${className}`}>{children}</span>;
}

export function OfferBadge({ status }: { status: OfferStatus }) {
  const t = useT();
  return <Badge className={OFFER_STATUS[status].className}>{t(OFFER_STATUS[status].label)}</Badge>;
}

export function RequestBadge({ request }: { request: TransportRequest }) {
  const t = useT();
  return <Badge className={STATUS[request.status].className}>{t(STATUS[request.status].label)}</Badge>;
}

/** The first photo of the request, or the cargo kind's icon when there is none */
export function RequestThumb({ request, className = "size-16" }: { request: TransportRequest; className?: string }) {
  if (request.photos[0])
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={request.photos[0]} alt="" loading="lazy" className={`${className} shrink-0 rounded-xl object-cover`} />;
  const Icon = CATEGORY_ICONS[request.category] ?? Package;
  return (
    <span className={`${className} flex shrink-0 items-center justify-center text-navy-300`}>
      <Icon className="size-7" strokeWidth={1.5} aria-hidden />
    </span>
  );
}

/** A bolt with sharp corners; Lucide's is rounded */
export function UrgentBolt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M15 1 4 14h7l-3 9 12-13h-7l2-9Z" />
    </svg>
  );
}

/** The customer needs it soon: carriers see it first */
export function UrgentTag() {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-0.5 text-xs font-bold tracking-wider text-urgent">
      <UrgentBolt className="size-4" />
      {t("HITNO")}
    </span>
  );
}

/** A request sent from a carrier's profile: only that carrier sees it */
export function PrivateTag() {
  const t = useT();
  return (
    <span className="rounded-full inline-flex items-center gap-1 bg-hot-50 px-2 py-0.5 text-xs font-semibold text-hot-ink" title={t("Vidi ga samo jedan prevoznik")}>
      <Lock className="size-3" aria-hidden />
      {t("Privatni")}
    </span>
  );
}

export function Route({ request, className = "" }: { request: TransportRequest; className?: string }) {
  const t = useT();
  return (
    <span className={`flex flex-wrap items-center gap-x-2 ${className}`}>
      {request.pickup_city}
      <ArrowRight className="size-[0.8em] text-accent-ink" aria-label={t("do")} />
      {request.dropoff_city}
      {request.urgent && <UrgentTag />}
      {request.target_carrier_id && <PrivateTag />}
    </span>
  );
}

/** Title block of a request detail page, with a link back to the list */
export function RequestHeader({ request, back, badge }: { request: TransportRequest; back: { href: string; label: string }; badge?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      <BackLink href={back.href}>{back.label}</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">
          <Route request={request} />
        </h1>
        {badge}
      </div>
    </div>
  );
}

/** Each fact gets an icon, so the list reads at a glance; by our label, before translation */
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

/** Key facts of a request: two in a row with their icons, then what is moved and the photos. Labels, in `extra` too, are msg() and translated here */
export function RequestFacts({ request, extra = [] }: { request: TransportRequest; extra?: [string, ReactNode][] }) {
  const t = useT();
  const rows: [string, ReactNode][] = [
    [msg("Datum"), t.range(request.transport_date, request.transport_date_to)],
    [msg("Vrsta"), t(CATEGORIES[request.category])],
    ...extra,
  ];
  // Optional details, only those the customer gave
  const details: [string, ReactNode][] = (
    [
      [msg("Količina"), request.size && t(SIZES[request.size])],
      [msg("Težina"), request.weight_kg && t("oko {n} kg", { n: t.number(request.weight_kg) })],
      request.auction_ends_at ? [msg("Početna cijena"), request.budget_km && t.km(request.budget_km)] : [msg("Budžet"), request.budget_km && t("do {price}", { price: t.km(request.budget_km) })],
      [msg("Utovar"), floorText(t, request.pickup_floor, request.pickup_elevator)],
      [msg("Istovar"), floorText(t, request.dropoff_floor, request.dropoff_elevator)],
      [msg("Nošenje"), request.needs_help && t("Treba pomoć")],
    ] as [string, ReactNode][]
  ).filter(([, value]) => value);
  rows.push(...details);
  return (
    <section className="card flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="detalji">
      <h2 id="detalji" className="text-lg font-semibold text-navy-950">
        {t("Detalji prevoza")}
      </h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
        {rows.map(([label, value]) => {
          const Icon = FACT_ICONS[label] ?? Package;
          return (
            <div key={label} className="flex items-start gap-3">
              <Icon className="mt-0.5 size-5 shrink-0 text-hot-ink" strokeWidth={1.75} aria-hidden />
              <div className="min-w-0">
                <dt className="text-xs font-medium text-navy-500">{t(label)}</dt>
                <dd className="mt-0.5 font-semibold text-navy-950 tabular-nums">{value}</dd>
              </div>
            </div>
          );
        })}
      </dl>
      <div>
        <p className={labelClass}>{t("Šta se prevozi")}</p>
        <p className="mt-1 wrap-anywhere whitespace-pre-line text-navy-900">{request.cargo}</p>
      </div>
      {request.photos?.length > 0 && (
        <div>
          <p className={labelClass}>{t("Fotografije")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {request.photos.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className="block size-28 overflow-hidden rounded-xl bg-navy-50 hover:opacity-90">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={t("Fotografija tereta {n}", { n: i + 1 })} className="size-full object-cover" />
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function VehicleLine({ vehicle }: { vehicle: Vehicle }) {
  const t = useT();
  const Icon = VEHICLE_ICONS[vehicle.type];
  return (
    <span className="flex items-center gap-3">
      {vehicle.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={vehicle.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
      ) : (
        Icon && <Icon className="size-6 shrink-0 text-navy-400" strokeWidth={1.5} aria-hidden />
      )}
      <span className="min-w-0 text-sm">
        <span className="block truncate font-semibold text-navy-950">{vehicle.name || t(VEHICLES[vehicle.type])}</span>
        <span className="block truncate text-navy-500">
          {t(VEHICLES[vehicle.type])}, {t(payloadClass(vehicle.payload_kg))}{vehicle.has_lift ? `, ${t("rampa")}` : ""}
        </span>
      </span>
    </span>
  );
}

/** The other side's details after an accepted offer */
export function ContactCard({ title, contact }: { title: string; contact: Contact }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent-300 bg-accent-50 p-5">
      <p className="text-sm font-semibold text-accent-ink">{title}</p>
      <p className="text-lg font-semibold text-navy-950">{contact.name}</p>
      <div className="flex flex-col gap-2 text-sm">
        {contact.phone && (
          <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 font-medium text-navy-900 hover:text-accent-ink">
            <Phone className="size-4 text-accent-ink" aria-hidden />
            {contact.phone}
          </a>
        )}
        <a href={`mailto:${contact.email}`} className="flex items-center gap-2 font-medium text-navy-900 hover:text-accent-ink">
          <Mail className="size-4 text-accent-ink" aria-hidden />
          {contact.email}
        </a>
      </div>
    </div>
  );
}
