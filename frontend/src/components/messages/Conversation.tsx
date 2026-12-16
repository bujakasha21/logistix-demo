"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, CalendarCheck, Handshake, SendHorizontal } from "lucide-react";
import { answerProposal, loadThread, proposeAgreement, sendMessage } from "@/app/dashboard/poruke/actions";
import { ContactCard, OfferBadge, Route } from "@/components/offers/parts";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { PROPOSAL_STATUS, messageTime, type Message, type Thread } from "@/lib/messages";
import { formatKm, parsePrice } from "@/lib/offers";
import { formatDate } from "@/lib/requests";

// New messages from the other side show up within this time while the page is open
const POLL_MS = 5000;

/** Conversation on one offer: messages, and the price-and-day agreement both sides confirm */
export function Conversation({ initial }: { initial: Thread }) {
  const [thread, setThread] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { offer } = thread;
  const requestHref = thread.as_customer ? `/dashboard/zahtjevi/${offer.request.id}` : `/dashboard/ture/${offer.request.id}`;

  const reload = async () => {
    const fresh = await loadThread(offer.id);
    if (fresh) setThread(fresh);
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

  // Keep the newest message in view
  const count = thread.messages.length;
  // Braces: newer browsers return a promise from scrollIntoView, which must not become the effect's cleanup
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);

  const act = (run: () => Promise<{ error?: string }>, onDone?: () => void) =>
    start(async () => {
      const result = await run();
      setError(result.error ?? "");
      if (!result.error) onDone?.();
      await reload();
    });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link href="/dashboard/poruke" className="flex items-center gap-1.5 self-start text-sm font-medium text-navy-500 hover:text-navy-950">
          <ArrowLeft className="size-4" aria-hidden />
          Poruke
        </Link>
        <div className="card flex flex-wrap items-end justify-between gap-3 p-5">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{thread.other_name}</h1>
            <Link href={requestHref} className="mt-1 inline-flex text-navy-500 hover:text-navy-950">
              <Route request={offer.request} />
            </Link>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <p className="text-2xl font-semibold text-navy-950 tabular-nums">{formatKm(offer.price_km)}</p>
            {offer.agreed_date ? (
              <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                <CalendarCheck className="size-4" aria-hidden />
                {formatDate(offer.agreed_date)}
              </p>
            ) : (
              <OfferBadge status={offer.status} />
            )}
          </div>
        </div>
      </div>

      {offer.contact && <ContactCard title={thread.as_customer ? "Kontakt prevoznika" : "Kontakt korisnika"} contact={offer.contact} />}

      <ol className="flex flex-col gap-3" aria-label="Poruke">
        {thread.messages.map((m) => (
          <MessageItem
            key={m.id}
            message={m}
            otherName={thread.other_name}
            busy={pending}
            onAnswer={(answer) => act(() => answerProposal(m.id, answer))}
          />
        ))}
      </ol>
      <div ref={end} />

      {error && <Alert>{error}</Alert>}

      {thread.can_propose && <ProposalForm thread={thread} busy={pending} onSubmit={(price, day, done) => act(() => proposeAgreement(offer.id, price, day), done)} />}

      {thread.can_write ? (
        <Composer busy={pending} onSend={(body, done) => act(() => sendMessage(offer.id, body), done)} />
      ) : (
        <p className="border-t border-navy-100 pt-4 text-sm text-navy-500">{offer.status === "accepted" ? "Razgovor je zatvoren jer je druga strana obrisala nalog." : "Razgovor je zatvoren jer ponuda više nije aktivna."}</p>
      )}
    </div>
  );
}

function MessageItem({
  message: m,
  otherName,
  busy,
  onAnswer,
}: {
  message: Message;
  otherName: string;
  busy: boolean;
  onAnswer: (answer: "accept" | "decline") => void;
}) {
  if (m.kind === "system") {
    return (
      <li className="self-center px-3 py-1 text-center text-xs text-navy-500">
        {m.body} <span className="text-navy-300 tabular-nums">· {messageTime(m.created_at)}</span>
      </li>
    );
  }

  if (m.kind === "proposal") {
    const waiting = m.proposal_status === "pending";
    const agreed = m.proposal_status === "accepted";
    return (
      <li className={`flex flex-col gap-4 border p-5 ${agreed ? "border-emerald-300" : waiting ? "border-accent-500" : "border-navy-100 opacity-60"}`}>
        <p className="flex items-center gap-2 text-sm font-medium text-navy-500">
          <Handshake className="size-4 text-accent-ink" aria-hidden />
          {m.mine ? "Tvoj prijedlog dogovora" : `${otherName} predlaže dogovor`}
          <span className="ml-auto text-xs text-navy-400 tabular-nums">{messageTime(m.created_at)}</span>
        </p>
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className={labelClass}>Cijena</dt>
            <dd className="text-2xl font-semibold text-navy-950 tabular-nums">{formatKm(m.price_km ?? 0)}</dd>
          </div>
          <div>
            <dt className={labelClass}>Datum prevoza</dt>
            <dd className="text-2xl font-semibold text-navy-950 tabular-nums">{m.transport_date && formatDate(m.transport_date)}</dd>
          </div>
        </dl>
        {waiting && !m.mine ? (
          <div className="flex flex-wrap items-center gap-5 border-t border-navy-100 pt-4">
            <Button type="button" onClick={() => onAnswer("accept")} loading={busy}>
              Potvrđujem dogovor
            </Button>
            <button type="button" onClick={() => onAnswer("decline")} disabled={busy} className="text-sm font-medium text-navy-500 hover:text-red-600 disabled:opacity-50">
              Odbij
            </button>
          </div>
        ) : (
          <p className={`text-sm font-medium ${agreed ? "text-emerald-700" : "text-navy-500"}`}>
            {waiting ? `Čeka da ${otherName} potvrdi.` : PROPOSAL_STATUS[m.proposal_status ?? "pending"]}
          </p>
        )}
      </li>
    );
  }

  return (
    <li className={`flex max-w-[85%] flex-col gap-1 ${m.mine ? "items-end self-end" : "items-start self-start"}`}>
      <p className={`rounded-2xl px-4 py-2.5 whitespace-pre-line ${m.mine ? "rounded-br-md bg-accent-500 text-white" : "rounded-bl-md bg-navy-100 text-navy-950"}`}>{m.body}</p>
      <span className="text-xs text-navy-400 tabular-nums">{messageTime(m.created_at)}</span>
    </li>
  );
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
function ProposalForm({ thread, busy, onSubmit }: { thread: Thread; busy: boolean; onSubmit: (price: number, day: string, done: () => void) => void }) {
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(formatNumber(thread.offer.price_km));
  const days = daysBetween(thread.date_from, thread.date_to);
  const [day, setDay] = useState(days.length === 1 ? days[0] : "");
  const [problem, setProblem] = useState("");

  if (!open) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-accent-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-navy-700">Dogovorili ste se? Izaberi dan i cijenu, a {thread.other_name} potvrdi jednim klikom.</p>
        <Button type="button" onClick={() => setOpen(true)} className="shrink-0">
          <Handshake className="size-4" aria-hidden />
          Dogovori se
        </Button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-6 rounded-2xl border border-accent-300 bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const value = parsePrice(price);
        if (!day) return setProblem("Izaberi dan prevoza.");
        if (!value) return setProblem("Upiši cijenu u KM, npr. 250.");
        setProblem("");
        onSubmit(value, day, () => setOpen(false));
      }}
    >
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
      {problem && <p className="text-sm text-red-600">{problem}</p>}
      <div className="flex flex-wrap items-center gap-5">
        <Button type="submit" loading={busy}>
          Pošalji na potvrdu
        </Button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-medium text-navy-500 hover:text-navy-950">
          Odustani
        </button>
      </div>
    </form>
  );
}

function Composer({ busy, onSend }: { busy: boolean; onSend: (body: string, done: () => void) => void }) {
  const [body, setBody] = useState("");
  const send = () => {
    const text = body.trim();
    if (text) onSend(text, () => setBody(""));
  };
  return (
    <form
      className="sticky bottom-20 flex items-end gap-3 rounded-2xl border border-navy-100 bg-card p-3 lg:bottom-4"
      onSubmit={(e) => {
        e.preventDefault();
        send();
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
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          // Enter sends, Shift+Enter starts a new line
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        placeholder="Napiši poruku"
        className={`${inputClass} field-sizing-content max-h-40 resize-none`}
      />
      <Button type="submit" loading={busy} disabled={!body.trim()} aria-label="Pošalji poruku" className="h-12 px-4">
        <SendHorizontal className="size-4" aria-hidden />
      </Button>
    </form>
  );
}
