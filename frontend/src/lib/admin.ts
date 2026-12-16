import type { MonthStats } from "./analytics";
import type { Role } from "./profile";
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
};

export const REPORT_REASONS = {
  fraud: "Prevara ili pokušaj prevare",
  no_show: "Nije došao ili nije ispoštovao dogovor",
  rude: "Uvrede ili prijetnje",
  spam: "Lažan oglas ili spam",
  other: "Nešto drugo",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
