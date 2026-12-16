"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, CalendarCheck, Handshake } from "lucide-react";
import { rejectOffer } from "@/app/dashboard/offer-actions";
import { answerProposal, loadThread, proposeAgreement, sendMessage } from "@/app/dashboard/poruke/actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Avatar } from "@/components/dashboard/Avatar";
import { OfferBadge, Route } from "@/components/offers/parts";
import { ReportButton } from "@/components/reports/ReportButton";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { PROPOSAL_STATUS, clock, dayLabel, dayOf, sameGroup, type Message, type OtherSide, type Thread } from "@/lib/messages";
import { formatKm, parsePrice } from "@/lib/offers";
import { formatDate } from "@/lib/requests";
import { PersonPanel } from "./PersonPanel";

// New messages from the other side show up within this time while the page is open
const POLL_MS = 5000;

// Closer to the end than this counts as "at the end": new messages then pull the list down
const NEAR_END_PX = 80;

/**
 * Conversation on one offer: messages, and the price-and-day agreement both sides confirm.
 * The messages scroll inside their own panel, with the text field always under them; the page itself stays still.
 */
export function Conversation({ initial }: { initial: Thread }) {
  const [thread, setThread] = useState(initial);
  // Shown at once, before the server has answered
  const [sending, setSending] = useState<{ key: number; body: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [proposing, setProposing] = useState(false);
  const [away, setAway] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  // Grows with everything the user does, so an answer that was asked for earlier cannot undo it
  const version = useRef(0);
  const router = useRouter();
  const { offer } = thread;
  const requestHref = thread.as_customer ? `/dashboard/zahtjevi/${offer.request.id}` : `/dashboard/ture/${offer.request.id}`;

  const reload = async () => {
    const asked = version.current;
    const next = await loadThread(offer.id);
    if (!next || asked !== version.current) return;
    // Nothing new: keep the same object, so nothing is drawn again
    setThread((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
  };

  // Opening the conversation marked it read; refresh so the menu's unread count drops
  useEffect(() => {
    router.refresh();
  }, [router, offer.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) reload();
    }, POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer.id]);

  // Stay at the newest message when one arrives or the panel gets shorter (a long text being typed),
  // unless the user has scrolled up to read. Runs before the browser paints, so nothing jumps.
  useLayoutEffect(() => {
    const panel = list.current!;
    const follow = () => {
      if (atEnd.current) panel.scrollTop = panel.scrollHeight;
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(panel);
    observer.observe(panel.firstElementChild!);
    return () => observer.disconnect();
  }, []);

  const act = (run: () => Promise<{ error?: string }>, onDone?: () => void) =>
    start(async () => {
      version.current++;
      const result = await run();
      setError(result.error ?? "");
      if (!result.error) onDone?.();
      await reload();
    });

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    const key = ++version.current;
    atEnd.current = true;
    setDraft("");
    setError("");
    setSending((all) => [...all, { key, body }]);
    const { message, error: problem } = await sendMessage(offer.id, body);
    version.current++;
    setSending((all) => all.filter((m) => m.key !== key));
    if (message) setThread((now) => ({ ...now, messages: [...now.messages.filter((m) => m.id !== message.id), message] }));
    else {
      setError(problem ?? "Poruka nije poslana. Pokušaj ponovo.");
      // Give the text back, unless something new is being typed
      setDraft((now) => now || body);
    }
  };

  return (
    // The chat on the left, the other person on the right; on a phone the person comes under the chat
    <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
      <div className="card flex h-[calc(100dvh-11.5rem)] min-h-[26rem] flex-col lg:sticky lg:top-[6.5rem] lg:h-[calc(100dvh-8.5rem)]">
        <div className="flex items-center gap-3 border-b border-navy-100 py-3 pr-4 pl-2 sm:pr-5">
          <Link href="/dashboard/poruke" aria-label="Nazad na poruke" title="Nazad na poruke" className="grid size-10 shrink-0 place-items-center text-navy-500 transition-colors hover:text-icon-hover">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <Avatar name={thread.other_name} image={thread.other.avatar_url} size={40} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-navy-950">{thread.other_name}</h1>
            <Link href={requestHref} className="block text-sm text-navy-500 hover:text-navy-950">
              <Route request={offer.request} />
            </Link>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <p className="text-lg font-semibold text-navy-950 tabular-nums">{formatKm(offer.price_km)}</p>
            {offer.agreed_date ? (
              <p className="flex items-center gap-1.5 text-sm font-medium text-accent-ink">
                <CalendarCheck className="size-4" aria-hidden />
                {formatDate(offer.agreed_date)}
              </p>
            ) : (
              <OfferBadge status={offer.status} />
            )}
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={list}
            onScroll={(e) => {
              const p = e.currentTarget;
              atEnd.current = p.scrollHeight - p.scrollTop - p.clientHeight < NEAR_END_PX;
              setAway(!atEnd.current);
            }}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            <div className="p-4 sm:p-5">
              <ol className="flex flex-col" aria-label="Poruke">
                {thread.messages.map((m, i, all) => (
                  <Fragment key={m.id}>
                    {(i === 0 || dayOf(all[i - 1].created_at) !== dayOf(m.created_at)) && <DayLine>{dayLabel(m.created_at)}</DayLine>}
                    <MessageItem
                      message={m}
                      follows={sameGroup(all[i - 1], m)}
                      ends={!sameGroup(m, all[i + 1])}
                      other={thread.other}
                      busy={pending}
                      onAnswer={(answer) => act(() => answerProposal(m.id, answer))}
                    />
                  </Fragment>
                ))}
                {sending.map((m) => (
                  <Bubble key={`s${m.key}`} mine body={m.body} note="Šalje se" />
                ))}
              </ol>
            </div>
          </div>
          {away && (
            <button
              type="button"
              onClick={() => list.current!.scrollTo({ top: list.current!.scrollHeight, behavior: "smooth" })}
              aria-label="Na najnoviju poruku"
              className="absolute bottom-3 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-navy-200 bg-card text-navy-700 transition-colors hover:text-icon-hover"
            >
              <ArrowDown className="size-4" aria-hidden />
            </button>
          )}
        </div>

        <div className="flex max-h-[65%] shrink-0 flex-col gap-3 overflow-y-auto p-3 pt-0 sm:px-5 sm:pb-5">
          {error && <Alert>{error}</Alert>}
          {thread.can_propose && proposing && (
            <ProposalForm thread={thread} busy={pending} onClose={() => setProposing(false)} onSubmit={(price, day) => act(() => proposeAgreement(offer.id, price, day), () => setProposing(false))} />
          )}
          {thread.can_write ? (
            <Composer body={draft} onChange={setDraft} onSend={send}>
              {thread.can_propose && !proposing && (
                <button
                  type="button"
                  onClick={() => setProposing(true)}
                  title={`Izaberi dan i cijenu, a ${thread.other_name} potvrdi jednim klikom`}
                  className="flex h-9 items-center gap-2 rounded-full bg-accent-50 px-4 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-500 hover:text-white"
                >
                  <Handshake className="size-4" aria-hidden />
                  Dogovori se
                </button>
              )}
            </Composer>
          ) : (
            <p className="py-1 text-sm text-navy-500">{offer.status === "accepted" ? "Razgovor je zatvoren jer je druga strana obrisala nalog." : "Razgovor je zatvoren jer ponuda više nije aktivna."}</p>
          )}
        </div>
      </div>

      <PersonPanel thread={thread} requestHref={requestHref}>
        {thread.as_customer && offer.status === "pending" && (
          <ConfirmButton
            label="Odbij ponudu"
            question="Prevoznik više neće moći poslati ponudu, a razgovor se zatvara."
            confirm="Da, odbij"
            busy={pending}
            onConfirm={() => act(() => rejectOffer(offer.id))}
          />
        )}
        <ReportButton target="offer" id={offer.id} label={thread.as_customer ? "Prijavi prevoznika" : "Prijavi korisnika"} />
      </PersonPanel>
    </div>
  );
}

/** Text in the middle of a hairline: a new day */
function DayLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center gap-4 py-4 text-xs font-medium text-navy-500 first:pt-0">
      <span className="h-px flex-1 bg-navy-100" aria-hidden />
      {children}
      <span className="h-px flex-1 bg-navy-100" aria-hidden />
    </li>
  );
}

/** `photo`: whose it is, beside the last bubble of their block; without `note` the next bubble belongs to the same block */
function Bubble({ mine, body, note, follows = false, photo }: { mine: boolean; body: string | null; note?: string; follows?: boolean; photo?: ReactNode }) {
  return (
    <li className={`flex max-w-[85%] gap-2.5 sm:max-w-[75%] ${follows ? "pt-1" : "pt-3"} ${mine ? "self-end" : "self-start"}`}>
      {!mine && <span className="w-7 shrink-0 self-end pb-5">{note && photo}</span>}
      <div className={`flex min-w-0 flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
        <p className={`max-w-full rounded-[1.125rem] px-4 py-2.5 wrap-anywhere whitespace-pre-line ${mine ? "bg-accent-500 text-white" : "bg-navy-100 text-navy-950"}`}>{body}</p>
        {note && <span className="px-1 text-xs text-navy-500 tabular-nums">{note}</span>}
      </div>
    </li>
  );
}

function MessageItem({
  message: m,
  follows,
  ends,
  other,
  busy,
  onAnswer,
}: {
  message: Message;
  /** Part of the block above it / last of its block */
  follows: boolean;
  ends: boolean;
  other: OtherSide;
  busy: boolean;
  onAnswer: (answer: "accept" | "decline") => void;
}) {
  if (m.kind === "system") {
    return (
      <li className="self-center px-3 pt-3 text-center text-xs text-navy-500">
        {m.body} <span className="text-navy-400 tabular-nums">{clock(m.created_at)}</span>
      </li>
    );
  }

  if (m.kind === "proposal") {
    const waiting = m.proposal_status === "pending";
    const agreed = m.proposal_status === "accepted";
    return (
      <li className={`mt-3 flex flex-col gap-4 rounded-[1.125rem] border p-4 sm:p-5 ${agreed ? "border-accent-300" : waiting ? "border-accent-500" : "border-navy-100 opacity-60"}`}>
        <p className="flex items-center gap-2 text-sm font-medium text-navy-500">
          <Handshake className="size-4 text-accent-ink" aria-hidden />
          {m.mine ? "Tvoj prijedlog dogovora" : `${other.name} predlaže dogovor`}
          <span className="ml-auto shrink-0 text-xs text-navy-400 tabular-nums">{clock(m.created_at)}</span>
        </p>
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className={labelClass}>Cijena</dt>
            <dd className="text-lg font-semibold text-navy-950 sm:text-2xl tabular-nums">{formatKm(m.price_km ?? 0)}</dd>
          </div>
          <div>
            <dt className={labelClass}>Datum prevoza</dt>
            <dd className="text-lg font-semibold text-navy-950 sm:text-2xl tabular-nums">{m.transport_date && formatDate(m.transport_date)}</dd>
          </div>
        </dl>
        {waiting && !m.mine ? (
          <div className="flex flex-wrap items-center gap-5 border-t border-navy-100 pt-4">
            <Button type="button" onClick={() => onAnswer("accept")} loading={busy}>
              Potvrđujem dogovor
            </Button>
            <button type="button" onClick={() => onAnswer("decline")} disabled={busy} className="text-sm font-medium text-navy-500 hover:text-hot-ink disabled:opacity-50">
              Odbij
            </button>
          </div>
        ) : (
          <p className={`text-sm font-medium ${agreed ? "text-accent-ink" : "text-navy-500"}`}>
            {waiting ? `Čeka da ${other.name} potvrdi.` : PROPOSAL_STATUS[m.proposal_status ?? "pending"]}
          </p>
        )}
      </li>
    );
  }

  return <Bubble mine={m.mine} body={m.body} follows={follows} note={ends ? clock(m.created_at) : undefined} photo={<Avatar name={other.name} image={other.avatar_url} size={28} />} />;
}

const WEEKDAYS = ["Ned", "Pon", "Uto", "Sri", "Čet", "Pet", "Sub"];

/** Every day from `from` to `to` ("YYYY-MM-DD"), at most a month of them */
function daysBetween(from: string, to: string) {
  const days: string[] = [];
  const d = new Date(`${from}T12:00:00`);
  while (days.length < 31) {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (iso > to) break;
    days.push(iso);
    d.setDate(d.getDate() + 1);
  }
  return days;
}

/** "Agree": pick one of the request's days and confirm the price; the other side confirms with one click */
function ProposalForm({ thread, busy, onClose, onSubmit }: { thread: Thread; busy: boolean; onClose: () => void; onSubmit: (price: number, day: string) => void }) {
  const [price, setPrice] = useState(formatNumber(thread.offer.price_km));
  const days = daysBetween(thread.date_from, thread.date_to);
  const [day, setDay] = useState(days.length === 1 ? days[0] : "");
  const [problem, setProblem] = useState("");

  return (
    <form
      className="flex flex-col gap-5 rounded-[1.125rem] border border-accent-300 bg-card p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const value = parsePrice(price);
        if (!day) return setProblem("Izaberi dan prevoza.");
        if (!value) return setProblem("Upiši cijenu u KM, npr. 250.");
        setProblem("");
        onSubmit(value, day);
      }}
    >
      <p className="text-sm text-navy-600">Izaberi dan i cijenu. Dogovor važi kad {thread.other_name} potvrdi.</p>
      <fieldset className="flex flex-col gap-3">
        <legend className={`mb-3 ${labelClass}`}>Koji dan?</legend>
        <div className="flex flex-wrap gap-2">
          {days.map((d) => {
            const date = new Date(`${d}T12:00:00`);
            return (
              <label
                key={d}
                className="flex min-w-16 cursor-pointer flex-col items-center rounded-xl border border-navy-100 px-3 py-2 text-navy-700 hover:border-navy-300 has-[:checked]:border-accent-500 has-[:checked]:bg-accent-500 has-[:checked]:text-white has-[:focus-visible]:outline-2"
              >
                <input type="radio" name="proposal-day" value={d} checked={day === d} onChange={() => setDay(d)} className="sr-only" />
                <span className="text-xs">{WEEKDAYS[date.getDay()]}</span>
                <span className="font-semibold tabular-nums">
                  {date.getDate()}.{date.getMonth() + 1}.
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="proposal-price" className={labelClass}>
          Cijena
        </label>
        <div className="relative">
          <input id="proposal-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputClass} pr-10 text-2xl font-semibold`} />
          <span className="pointer-events-none absolute right-0 bottom-3 text-sm font-medium text-navy-400">KM</span>
        </div>
      </div>
      {problem && <p className="text-sm text-hot-ink">{problem}</p>}
      <div className="flex flex-wrap items-center gap-5">
        <Button type="submit" loading={busy}>
          Pošalji na potvrdu
        </Button>
        <button type="button" onClick={onClose} className="text-sm font-medium text-navy-500 hover:text-navy-950">
          Odustani
        </button>
      </div>
    </form>
  );
}

/** One rounded box: the text on top, under it the actions (`children`) and the round send button; without actions all in one row */
function Composer({ body, onChange, onSend, children }: { body: string; onChange: (body: string) => void; onSend: () => void; children?: ReactNode }) {
  return (
    <form
      className={`flex gap-1 rounded-[1.5rem] ${children ? "flex-col" : "items-end"} border border-navy-200 bg-navy-50 p-2 transition-colors focus-within:border-accent-500`}
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      <label htmlFor="message" className="sr-only">
        Poruka
      </label>
      <textarea
        id="message"
        rows={1}
        value={body}
        maxLength={2000}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Enter sends, Shift+Enter starts a new line
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        placeholder="Napiši poruku"
        className="field-sizing-content max-h-32 min-h-10 w-full min-w-0 resize-none bg-transparent px-3 py-2 text-base text-navy-950 placeholder:text-navy-500"
      />
      <div className="flex items-center gap-2">
        {children}
        <Button type="submit" disabled={!body.trim()} aria-label="Pošalji poruku" className="ml-auto size-9 shrink-0 rounded-full! p-0!">
          <ArrowUp className="size-[18px]" aria-hidden />
        </Button>
      </div>
    </form>
  );
}
