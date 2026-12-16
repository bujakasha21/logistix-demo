import type { ReportReason } from "./admin";

/** One message between the admin and one of the two people in a report */
export type ReportMessage = { id: number; from_admin: boolean; body: string; photos: string[]; created_at: string };

/** A report the user sent, or (`about_me`) one the admin asks them about: of that they know only that the admin wrote */
export type MyReport = {
  id: number;
  about_me: boolean;
  subject_name: string | null;
  reason: ReportReason | null;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
  /** The admin waits for an answer */
  to_answer: boolean;
};

export type MyReportThread = MyReport & { messages: ReportMessage[] };
