import type { ReactNode } from "react";
import Link from "next/link";
import { Gavel, Package } from "lucide-react";
import { useT } from "#i18n";
import { UrgentBolt } from "@/components/offers/parts";
import { CATEGORY_ICONS, type TransportRequest } from "@/lib/requests";

const PATH = "M8 9 C 26 18, -4 30, 10 42 S 18 58, 22 62";

/** Dotted path from pickup to drop-off, drawn from the top (styles: .ride-path in globals.css) */
function RoutePath({ id }: { id: string }) {
  return (
    <svg className="ride-path" viewBox="0 0 36 66" fill="none" aria-hidden>
      <defs>
        <mask id={id}>
          <path className="reveal" d={PATH} stroke="#fff" strokeWidth="5" />
        </mask>
      </defs>
      <path d={PATH} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="3 5" mask={`url(#${id})`} />
      <circle className="start" cx="8" cy="6" r="3.5" fill="currentColor" />
      <g className="flag">
        <path d="M24 63 V 45" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path className="cloth" d="M25 45 h 9 l -2.5 3.5 l 2.5 3.5 h -9 z" fill="currentColor" />
      </g>
    </svg>
  );
}

/** A tour on the Ture page: the photo fills the card, the route sits on a dark fade */
export function RideCard({ request, href, corner }: { request: TransportRequest; href: string; corner?: ReactNode }) {
  const t = useT();
  const Icon = CATEGORY_ICONS[request.category] ?? Package;
  return (
    <Link href={href} className={`ride-card group ${request.urgent ? "is-urgent" : ""}`}>
      {request.photos[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={request.photos[0]} alt="" loading="lazy" />
      ) : (
        <span className="absolute inset-x-0 top-0 grid h-1/2 place-items-center text-white/25">
          <Icon className="size-16" strokeWidth={1.2} aria-hidden />
        </span>
      )}
      {(request.urgent || request.auction_ends_at) && (
        // Tags flush in the top-left corner; the last one rounds off
        <span className="absolute top-0 left-0 z-[1] flex overflow-hidden rounded-br-[0.875rem] text-[0.8125rem] font-bold">
          {request.urgent && (
            <span className="flex items-center gap-1.5 bg-[#a3101b] py-2 pr-3.5 pl-4">
              <UrgentBolt className="size-3.5" />
              {t("Hitno")}
            </span>
          )}
          {request.auction_ends_at && (
            <span className="flex items-center gap-1.5 bg-[#1c4fa3] py-2 pr-3.5 pl-4">
              <Gavel className="size-3.5" aria-hidden />
              {t("Licitacija")}
            </span>
          )}
        </span>
      )}
      {corner && <span className="absolute top-3 right-3 z-[1]">{corner}</span>}
      <span className="absolute inset-x-5 bottom-5 z-[1]">
        <span className="ride-route">
          <span className="ride-city">
            <span>{request.pickup_city}</span>
          </span>
          <span className="ride-city">
            <span>{request.dropoff_city}</span>
          </span>
          <RoutePath id={`ride-path-${request.id}`} />
        </span>
        <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold">
          {t("Vidi detaljno")}
          <i className="ride-go" aria-hidden />
        </span>
      </span>
    </Link>
  );
}

export function RideGrid({ children }: { children: ReactNode }) {
  return <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{children}</ul>;
}
