import type { Offer } from "./offers";
import { formatDate } from "./requests";

export type MessageKind = "text" | "system" | "proposal";
export type ProposalStatus = "pending" | "accepted" | "declined" | "superseded";

export type Message = {
  id: number;
  kind: MessageKind;
  body: string | null;
  price_km: number | null;
  transport_date: string | null;
  proposal_status: ProposalStatus | null;
  created_at: string;
  /** Written (or for a system line: caused) by the viewer */
  mine: boolean;
};

export type OtherSide = {
  name: string;
  avatar_url: string | null;
  city: string | null;
  member_since: string;
  rating_average: number | null;
  rating_count: number;
  completed_jobs: number;
};

export type Thread = {
  offer: Offer;
  /** The viewer is the customer of the request (otherwise the carrier) */
  as_customer: boolean;
  other_name: string;
  other: OtherSide;
  messages: Message[];
  can_write: boolean;
  can_propose: boolean;
  /** Days a proposal may name */
  date_from: string;
  date_to: string;
};

export type Conversation = { offer: Offer; as_customer: boolean; other_name: string; last_message: Message | null; unread: number };

export const PROPOSAL_STATUS: Record<ProposalStatus, string> = {
  pending: "Čeka potvrdu",
  accepted: "Dogovoreno",
  declined: "Odbijeno",
  superseded: "Zamijenjen novim prijedlogom",
};

// One time zone for the server and every browser, or the first paint would differ from the next
const ZONE = { timeZone: "Europe/Sarajevo" } as const;
/** "2026-12-16", the calendar day in BiH */
export const dayOf = (date: string | Date) => new Date(date).toLocaleDateString("sv-SE", ZONE);
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("sr-Latn-BA", { hour: "2-digit", minute: "2-digit", ...ZONE });

/** "Danas", "Juče" or "14.12.2026.", the line between two days of a conversation */
export function dayLabel(iso: string) {
  const day = dayOf(iso);
  if (day === dayOf(new Date())) return "Danas";
  if (day === dayOf(new Date(Date.now() - 24 * 60 * 60 * 1000))) return "Juče";
  return formatDate(day);
}

/** "14:05" today, "13.12. 14:05" earlier */
export function messageTime(iso: string) {
  const [, month, day] = dayOf(iso).split("-").map(Number);
  return dayOf(iso) === dayOf(new Date()) ? clock(iso) : `${day}.${month}. ${clock(iso)}`;
}

const GROUP_MS = 5 * 60 * 1000;

/** Two texts of one person within five minutes read as one block: one time and one photo under the last */
export function sameGroup(a: Message | undefined, b: Message | undefined) {
  return Boolean(
    a && b && a.kind === "text" && b.kind === "text" && a.mine === b.mine && dayOf(a.created_at) === dayOf(b.created_at) && Math.abs(Date.parse(b.created_at) - Date.parse(a.created_at)) < GROUP_MS,
  );
}

/** One-line preview of a message for the list */
export function preview(m: Message) {
  if (m.kind === "proposal") return `Prijedlog dogovora: ${m.price_km} KM`;
  return m.body ?? "";
}
