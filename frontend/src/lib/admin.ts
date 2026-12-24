import type { MonthStats } from "./analytics";
import { msg } from "./i18n/core";
import type { Message } from "./messages";
import type { Role } from "./profile";
import type { ReportMessage } from "./reports";
import type { RequestStatus } from "./requests";

export type AdminUser = {
  user_id: string;
  name: string | null;
  email: string | null;
  role: Role;
  is_admin: boolean;
  created_at: string;
  blocked_at: string | null;
  blocked_reason: string | null;
  requests: number;
  offers: number;
  carrier: {
    type: "individual" | "company";
    display_name: string | null;
    company_id_number: string | null;
    company_verified: boolean;
    base_city: string | null;
    setup_step: number;
  } | null;
};

export type AdminOverview = {
  users: number;
  carriers: number;
  /** Last 30 days */
  new_users: number;
  blocked: number;
  jib_waiting: number;
  reports_open: number;
  requests: number;
  requests_open: number;
  offers: number;
  jobs_done: number;
  jobs_upcoming: number;
  /** What the two sides agreed on; none of it goes through LogistiX */
  done_km: number;
  upcoming_km: number;
  avg_job_km: number | null;
  months: MonthStats[];
};

export type AdminJob = {
  id: number;
  category: string;
  cargo: string;
  pickup_city: string;
  dropoff_city: string;
  transport_date: string;
  transport_date_to: string | null;
  status: RequestStatus;
  created_at: string;
  private: boolean;
  customer_name: string | null;
  customer_email: string | null;
  offers: number;
  carrier_id: string | null;
  carrier_name: string | null;
  price_km: number | null;
  agreed_date: string | null;
};

type Person = { user_id: string; name: string; email: string | null };

export type AdminReport = {
  id: number;
  reporter: Person;
  subject: Person;
  subject_blocked: boolean;
  subject_is_carrier: boolean;
  /** All reports about this person, this one included */
  subject_reports: number;
  reason: ReportReason;
  details: string;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
  closed_at: string | null;
  source: "profile" | "request" | "conversation";
  route: string | null;
  /** One of the two wrote last and waits for the admin */
  to_answer: boolean;
};

/** What the app itself knows about someone */
export type ReportFacts = {
  role: Role;
  is_admin: boolean;
  blocked: boolean;
  member_since: string;
  email_verified: boolean;
  has_phone: boolean;
  phone_shared_with: number;
  company_verified: boolean;
  completed_jobs: number;
  cancelled_requests: number;
  rating_average: number | null;
  rating_count: number;
  /** Different people */
  reported_by: number;
  reports_sent: number;
  reports_sent_dismissed: number;
};

/** A line of the conversation the report was sent from; author null: the app itself */
export type ReportedMessage = Pick<Message, "id" | "kind" | "body" | "price_km" | "transport_date" | "proposal_status" | "created_at"> & { author: "reporter" | "subject" | null };

export type AdminReportDetail = AdminReport & {
  reporter_facts: ReportFacts;
  subject_facts: ReportFacts;
  reporter_messages: ReportMessage[];
  subject_messages: ReportMessage[];
  conversation: ReportedMessage[];
  agreed_km: number | null;
  agreed_date: string | null;
};

export const REPORT_REASONS = {
  fraud: msg("Prevara ili pokušaj prevare"),
  no_show: msg("Nije došao ili nije ispoštovao dogovor"),
  rude: msg("Uvrede ili prijetnje"),
  spam: msg("Lažan oglas ili spam"),
  other: msg("Nešto drugo"),
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
