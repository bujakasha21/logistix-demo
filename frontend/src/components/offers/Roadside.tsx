"use client";

import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, LocateFixed, TriangleAlert } from "lucide-react";
import { useT } from "#i18n";
import { endProblem, reportProblem } from "@/app/dashboard/offer-actions";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { msg } from "@/lib/i18n/core";
import type { Offer, Problem, ProblemKind } from "@/lib/offers";
import { PROBLEMS } from "@/lib/roadside";

type Position = { lat: number; lng: number };

const NO_LOCATION = msg("Lokacija nije dostupna. Dozvoli je u pregledniku pa probaj ponovo.");

const whereAmI = () =>
  new Promise<Position>((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error(NO_LOCATION));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => reject(new Error(NO_LOCATION)),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  });

/** Coordinates to read out to the road service; they stay on the phone */
export function MyLocation() {
  const t = useT();
  const [at, setAt] = useState<Position | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const text = at && `${at.lat.toFixed(5)}, ${at.lng.toFixed(5)}`;

  const find = async () => {
    setBusy(true);
    setError("");
    try {
      setAt(await whereAmI());
      setCopied(false);
    } catch (e) {
      setError(t((e as Error).message));
    }
    setBusy(false);
  };

  return (
    <section className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="gdje-sam">
      <div className="flex flex-col gap-1">
        <h2 id="gdje-sam" className="text-lg font-semibold text-navy-950">
          {t("Gdje sam?")}
        </h2>
        <p className="text-sm text-navy-500">{t("Pročitaj lokaciju operateru kad nazoveš. Ovdje je vidiš samo ti.")}</p>
      </div>
      {error && <Alert>{error}</Alert>}
      {text && (
        <p className="text-2xl font-semibold text-navy-950 tabular-nums" aria-live="polite">
          {text}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant={at ? "quiet" : "primary"} loading={busy} onClick={find} className="px-6">
          {!busy && <LocateFixed className="size-4" aria-hidden />}
          {t(at ? "Osvježi" : "Pokaži moju lokaciju")}
        </Button>
        {text && (
          <>
            <Button
              type="button"
              variant="quiet"
              className="px-6"
              onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setError(t("Kopiranje nije uspjelo. Prepiši brojeve.")))}
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {t(copied ? "Kopirano" : "Kopiraj")}
            </Button>
            <a
              href={`https://www.openstreetmap.org/?mlat=${at!.lat.toFixed(5)}&mlon=${at!.lng.toFixed(5)}#map=16/${at!.lat.toFixed(5)}/${at!.lng.toFixed(5)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-2 py-3 text-sm font-medium text-navy-700 hover:text-navy-950"
            >
              <ExternalLink className="size-4" aria-hidden />
              {t("Otvori na mapi")}
            </a>
          </>
        )}
      </div>
    </section>
  );
}

/** What happened and since when, for either side */
export function ProblemNote({ problem }: { problem: Problem }) {
  const t = useT();
  return (
    <div role="status" className="rounded-xl flex items-start gap-3 bg-hot-50 p-4 text-hot-ink">
      <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5 text-sm">
        <p className="text-base font-semibold">{t("{problem}, prevoz stoji", { problem: t(PROBLEMS[problem.kind]) })}</p>
        {problem.note && <p className="break-words text-navy-800">{problem.note}</p>}
        <p className="tabular-nums">{t("Prijavljeno {time}", { time: t.dayTime(problem.at) })}</p>
      </div>
    </div>
  );
}

/** The carrier's own reported problem, with the way out of it */
export function MyProblem({ offerId, problem }: { offerId: number; problem: Problem }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col gap-3">
      <ProblemNote problem={problem} />
      {error && <Alert>{error}</Alert>}
      <Button
        type="button"
        loading={pending}
        onClick={() => start(async () => setError((await endProblem(offerId)).error ?? ""))}
        className="self-start px-6"
      >
        {t("Nastavljam vožnju")}
      </Button>
    </div>
  );
}

/** Tells the customer of one job on the road that the vehicle stands still */
export function ProblemForm({ offer }: { offer: Offer }) {
  const t = useT();
  const [kind, setKind] = useState<ProblemKind | null>(null);
  const [note, setNote] = useState("");
  const [withLocation, setWithLocation] = useState(true);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const problem = offer.tracking?.problem;

  const send = () =>
    start(async () => {
      setError("");
      if (!kind) return setError(t("Izaberi šta se desilo."));
      let location: Position | null = null;
      if (withLocation) {
        try {
          location = await whereAmI();
        } catch {
          setWithLocation(false);
          return setError(t("Lokacija nije dostupna. Pošalji bez nje ili je dozvoli u pregledniku."));
        }
      }
      const result = await reportProblem(offer.id, kind, note, location);
      if (result.error) return setError(result.error);
      setKind(null);
      setNote("");
    });

  return (
    <section className="card flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-navy-950">{t(problem ? "Korisnik zna za zastoj" : "Javi korisniku")}</h2>
        <p className="text-sm text-navy-500">
          {offer.request.pickup_city} → {offer.request.dropoff_city}
          {offer.contact && `, ${offer.contact.name}`}
        </p>
      </div>
      {problem ? (
        <MyProblem offerId={offer.id} problem={problem} />
      ) : (
        <>
          <fieldset className="flex flex-wrap gap-2">
            <legend className={`${labelClass} mb-2`}>{t("Šta se desilo?")}</legend>
            {(Object.keys(PROBLEMS) as ProblemKind[]).map((k) => (
              <label
                key={k}
                className="cursor-pointer rounded-full border border-navy-200 px-4 py-2.5 text-sm font-semibold text-navy-700 transition-colors hover:border-navy-400 has-checked:border-deep has-checked:bg-deep has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-500"
              >
                <input type="radio" name={`problem-${offer.id}`} checked={kind === k} onChange={() => {
                    setKind(k);
                    setError("");
                  }} className="sr-only" />
                {k === "other" ? t("Nešto drugo") : t(PROBLEMS[k])}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t("Poruka (neobavezno)")}</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder={t("Npr. čekam šlep službu, kasnim oko 2 sata.")}
              className={`${inputClass} resize-y`}
            />
          </label>
          <label className="flex items-center gap-3 text-sm text-navy-800">
            <input type="checkbox" checked={withLocation} onChange={(e) => setWithLocation(e.target.checked)} className="size-5 accent-accent-500" />
            {t("Pokaži korisniku gdje je vozilo")}
          </label>
          {error && <Alert>{error}</Alert>}
          <Button type="button" loading={pending} onClick={send} className="self-start px-6">
            {t("Javi zastoj")}
          </Button>
        </>
      )}
    </section>
  );
}
