import type { Offer } from "./offers";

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

/** "14:05" today, "13.12. 14:05" earlier */
export function messageTime(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("sr-Latn-BA", { hour: "2-digit", minute: "2-digit" });
  const today = new Date().toDateString() === d.toDateString();
  return today ? time : `${d.getDate()}.${d.getMonth() + 1}. ${time}`;
}

/** One-line preview of a message for the list */
export function preview(m: Message) {
  if (m.kind === "proposal") return `Prijedlog dogovora: ${m.price_km} KM`;
  return m.body ?? "";
}
