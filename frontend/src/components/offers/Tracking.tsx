"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, LifeBuoy, LocateFixed, LocateOff } from "lucide-react";
import { useT } from "#i18n";
import { markStage, sendLocation } from "@/app/dashboard/offer-actions";
import { Alert, Button } from "@/components/ui";
import Link from "next/link";
import { ON_ROAD, STAGES, type Offer, type Tracking } from "@/lib/offers";
import { MyProblem, ProblemNote } from "./Roadside";
import { RouteMap, type MapRoute } from "./RouteMap";

type Point = [number, number];

const two = (n: number) => String(n).padStart(2, "0");
/** The four steps: done ones with their time, the next one marked as coming */
export function TrackingTimeline({ tracking }: { tracking: Tracking | null }) {
  const t = useT();
  const done = new Map(tracking?.steps.map((s) => [s.stage, s.at]));
  const next = STAGES.find((s) => !done.has(s.stage))?.stage;
  return (
    <ol className="flex flex-col">
      {STAGES.map((s, i) => {
        const at = done.get(s.stage);
        return (
          <li key={s.stage} className="relative flex gap-3 pb-5 last:pb-0">
            {/* The line down to the next step */}
            {i < STAGES.length - 1 && <span className={`absolute top-6 bottom-0 left-[0.6875rem] w-px ${at ? "bg-accent-500" : "bg-navy-100"}`} aria-hidden />}
            {at ? (
              <CircleCheck className="relative size-6 shrink-0 text-accent-ink" aria-hidden />
            ) : (
              <span className={`relative mt-1 ml-1 size-4 shrink-0 rounded-full border-2 ${s.stage === next ? "border-accent-500" : "border-navy-200"}`} aria-hidden />
            )}
            <span className="flex flex-col">
              <span className={at ? "font-semibold text-navy-950" : s.stage === next ? "font-medium text-navy-700" : "text-navy-400"}>{t(s.done)}</span>
              {at && <span className="text-xs text-navy-500 tabular-nums">{t.dayTime(at)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// The phone sends where it is at most this often
const SEND_EVERY_MS = 30_000;

/** The carrier's side of an agreed job: mark the next step, and share where the vehicle is while driving */
export function CarrierTracking({ offer }: { offer: Offer }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [sentAt, setSentAt] = useState<Date | null>(null);
  const lastSent = useRef(0);
  const steps = offer.tracking?.steps ?? [];
  const next = STAGES.find((s) => !steps.some((d) => d.stage === s.stage));
  const current = steps.at(-1)?.stage;
  const onRoad = current ? ON_ROAD.has(current) : false;

  useEffect(() => {
    if (!sharing || !onRoad) return;
    const watch = navigator.geolocation.watchPosition(
      async ({ coords }) => {
        if (Date.now() - lastSent.current < SEND_EVERY_MS) return;
        lastSent.current = Date.now();
        const result = await sendLocation(offer.id, coords.latitude, coords.longitude);
        if (result.error) setError(result.error);
        else setSentAt(new Date());
      },
      () => {
        setError(t("Lokacija nije dozvoljena. Dozvoli je u pregledniku pa probaj ponovo."));
        setSharing(false);
      },
      { enableHighAccuracy: true, maximumAge: 15_000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [sharing, onRoad, offer.id, t]);

  const mark = () =>
    start(async () => {
      const result = await markStage(offer.id, next!.stage);
      setError(result.error ?? "");
      if (next!.stage === "delivered") setSharing(false);
    });

  return (
    <article className="card flex flex-col gap-5 p-5 sm:p-6">
      <JobHead offer={offer} who={offer.contact ? `${offer.contact.name}${offer.contact.phone ? `, ${offer.contact.phone}` : ""}` : null} href={`/dashboard/ture/${offer.request.id}`} />
      {offer.tracking?.problem && <MyProblem offerId={offer.id} problem={offer.tracking.problem} />}
      <TrackingTimeline tracking={offer.tracking} />
      {error && <Alert>{error}</Alert>}
      {next && (
        <Button type="button" loading={pending} onClick={mark} className="self-start px-6">
          {t(next.action)}
        </Button>
      )}
      {onRoad && (
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              if (!sharing && !("geolocation" in navigator)) return setError(t("Ovaj uređaj ne može slati lokaciju."));
              setError("");
              setSharing(!sharing);
            }}
            className="flex items-center gap-2 self-start text-sm font-medium text-navy-700 hover:text-navy-950"
          >
            {sharing ? <LocateOff className="size-4" aria-hidden /> : <LocateFixed className="size-4 text-accent-ink" aria-hidden />}
            {t(sharing ? "Prestani dijeliti lokaciju" : "Dijeli lokaciju s korisnikom")}
          </button>
          <p className="text-xs text-navy-500">
            {sharing
              ? sentAt
                ? t("Lokacija poslata u {time}. Drži ovu stranicu otvorenu dok voziš.", { time: `${two(sentAt.getHours())}:${two(sentAt.getMinutes())}` })
                : t("Tražim lokaciju…")
              : t("Korisnik vidi vozilo na mapi dok je ova stranica otvorena. Poslije istovara lokacija se briše.")}
          </p>
          {!offer.tracking?.problem && (
            <Link href="/dashboard/pomoc" className="mt-3 flex items-center gap-2 self-start text-sm font-medium text-navy-700 hover:text-navy-950">
              <LifeBuoy className="size-4 text-hot-ink" aria-hidden />
              {t("Kvar ili zastoj? Pomoć na putu")}
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

/** The customer's view of one agreed job: the vehicle on the map while the carrier shares it, and the steps */
export function CustomerTracking({ offer, route }: { offer: Offer; route: MapRoute | null }) {
  const t = useT();
  const tracking = offer.tracking;
  const r = offer.request;
  const vehicle: Point | null = tracking?.lat && tracking.lng ? [Number(tracking.lat), Number(tracking.lng)] : null;
  const point = (lat: string | null, lng: string | null): Point | null => (lat && lng ? [Number(lat), Number(lng)] : null);
  return (
    <article className="card flex flex-col gap-5 p-5 sm:p-6">
      <JobHead offer={offer} who={offer.carrier.display_name} href={`/dashboard/zahtjevi/${r.id}`} />
      {tracking?.problem && <ProblemNote problem={tracking.problem} />}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <RouteMap from={point(r.pickup_lat, r.pickup_lng)} to={point(r.dropoff_lat, r.dropoff_lng)} route={route} vehicle={vehicle} />
          <p className="flex items-center gap-2 text-xs text-navy-500">
            <span className={`size-2.5 rounded-full ${vehicle ? "bg-hot" : "bg-navy-200"}`} aria-hidden />
            {vehicle && tracking?.seen_at ? t("Vozilo, lokacija: {time}. Osvježava se sama.", { time: t.dayTime(tracking.seen_at) }) : t("Prevoznik trenutno ne dijeli lokaciju.")}
          </p>
        </div>
        <TrackingTimeline tracking={tracking} />
      </div>
    </article>
  );
}

/** Route, day and the other side, linking to the job */
function JobHead({ offer, who, href }: { offer: Offer; who: string | null; href: string }) {
  const t = useT();
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <Link href={href} className="text-lg font-semibold text-navy-950 hover:underline">
          {offer.request.pickup_city} → {offer.request.dropoff_city}
        </Link>
        {who && <p className="text-sm text-navy-500">{who}</p>}
      </div>
      {offer.agreed_date && <span className="text-sm font-medium text-navy-700 tabular-nums">{t.date(offer.agreed_date)}</span>}
    </header>
  );
}

/** Reloads the page's data while something is on the road */
export function RefreshWhile({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), SEND_EVERY_MS);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
