import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, CalendarDays, CircleCheck, MapPin, Star } from "lucide-react";
import { Avatar } from "@/components/dashboard/Avatar";
import { ContactCard, Route, VehicleLine } from "@/components/offers/parts";
import type { Thread } from "@/lib/messages";
import { formatKm } from "@/lib/offers";
import { formatDate, formatRange } from "@/lib/requests";
import { formatRating } from "@/lib/reviews";

const quietLink = "text-sm font-medium text-navy-700 underline decoration-navy-200 underline-offset-4 hover:text-navy-950";

function Fact({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-sm text-navy-700">
      <Icon className="size-4 shrink-0 text-hot-ink" strokeWidth={1.75} aria-hidden />
      {children}
    </li>
  );
}

/** Beside the chat: who the other side is, how to reach them once agreed, and the job you are talking about */
export function PersonPanel({ thread, requestHref, children }: { thread: Thread; requestHref: string; children?: ReactNode }) {
  const { other, offer, as_customer } = thread;
  const { request, carrier } = offer;
  return (
    <aside className="flex flex-col gap-4" aria-label={as_customer ? "Prevoznik" : "Korisnik"}>
      <section className="card flex flex-col gap-5 p-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <Avatar name={other.name} image={other.avatar_url} size={80} />
          <div>
            <h2 className="flex items-center justify-center gap-1.5 text-lg font-bold text-navy-950">
              {other.name}
              {as_customer && carrier.company_verified && <BadgeCheck className="size-4 text-accent-ink" aria-label="Potvrđena firma" />}
            </h2>
            <p className="text-sm text-navy-500">{as_customer ? (carrier.type === "company" ? "Prevoznik, firma" : "Prevoznik, fizičko lice") : "Korisnik"}</p>
          </div>
        </div>
        <ul className="flex flex-col gap-3 border-t border-navy-100 pt-5">
          <Fact icon={Star}>
            {other.rating_average === null ? "Još nema ocjena" : `${formatRating(other.rating_average)} (broj ocjena: ${other.rating_count})`}
          </Fact>
          <Fact icon={CircleCheck}>Završeni prevozi: {other.completed_jobs}</Fact>
          {other.city && <Fact icon={MapPin}>{other.city}</Fact>}
          <Fact icon={CalendarDays}>Na LogistiX-u od {formatDate(other.member_since)}</Fact>
        </ul>
        {as_customer && offer.vehicle && (
          <div className="border-t border-navy-100 pt-5">
            <VehicleLine vehicle={offer.vehicle} />
          </div>
        )}
        {as_customer && (
          <Link href={`/dashboard/prevoznik/${encodeURIComponent(carrier.user_id)}`} className={`self-center ${quietLink}`}>
            Pogledaj profil
          </Link>
        )}
      </section>

      {offer.contact && <ContactCard title={as_customer ? "Kontakt prevoznika" : "Kontakt korisnika"} contact={offer.contact} />}

      <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-sm font-medium text-navy-500">{offer.agreed_date ? "Dogovoren prevoz" : "Prevoz"}</h2>
        <Route request={request} className="font-semibold text-navy-950" />
        <p className="line-clamp-3 text-sm wrap-anywhere text-navy-600">{request.cargo}</p>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-navy-500">Cijena</dt>
            <dd className="font-semibold text-navy-950 tabular-nums">{formatKm(offer.price_km)}</dd>
          </div>
          <div>
            <dt className="text-navy-500">Datum</dt>
            <dd className="font-semibold text-navy-950 tabular-nums">{offer.agreed_date ? formatDate(offer.agreed_date) : formatRange(request.transport_date, request.transport_date_to)}</dd>
          </div>
        </dl>
        <Link href={requestHref} className={`self-start ${quietLink}`}>
          {as_customer ? "Otvori zahtjev" : "Otvori turu"}
        </Link>
      </section>

      {children}
    </aside>
  );
}
