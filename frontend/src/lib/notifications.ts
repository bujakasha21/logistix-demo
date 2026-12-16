export type NotificationKind = "new_ride" | "offer_new" | "private_request" | "proposal" | "agreed" | "offer_rejected" | "tomorrow" | "rate_job" | "review" | "report" | "report_message" | "report_closed";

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

/** "upravo", "prije 5 min", "prije 3 h", "juče", then the date */
export function timeAgo(iso: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "upravo";
  if (minutes < 60) return `prije ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `prije ${hours} h`;
  if (hours < 48) return "juče";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}.`;
}
