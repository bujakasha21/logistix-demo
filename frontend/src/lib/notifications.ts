export type NotificationKind = "new_ride" | "offer_new" | "private_request" | "proposal" | "agreed" | "tracking" | "problem" | "outbid" | "offer_rejected" | "tomorrow" | "rate_job" | "review" | "report" | "report_message" | "report_closed";

export type Notification = {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string | null;
  link: string;
  created_at: string;
  read_at: string | null;
};

export type NotificationList = { items: Notification[]; unread: number };

/** "upravo", "prije 5 min", "prije 3 h", "juče" (the calendar day before), then the date; days as the reader's clock counts them */
export function timeAgo(iso: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "upravo";
  if (minutes < 60) return `prije ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `prije ${hours} h`;
  const at = new Date(iso);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (at.toDateString() === yesterday.toDateString()) return "juče";
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(at.getDate())}.${two(at.getMonth() + 1)}.${at.getFullYear()}.`;
}
