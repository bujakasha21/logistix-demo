"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CalendarCheck, Flag, Handshake, Lock, MessageSquareText, Star, XCircle, type LucideIcon } from "lucide-react";
import { readAllNotifications, readNotification } from "@/app/dashboard/notification-actions";
import { startProgress } from "@/components/loading/ProgressLine";
import { timeAgo, type Notification, type NotificationKind, type NotificationList } from "@/lib/notifications";

const ICONS: Record<NotificationKind, LucideIcon> = {
  offer_new: Handshake,
  private_request: Lock,
  proposal: MessageSquareText,
  agreed: CalendarCheck,
  offer_rejected: XCircle,
  review: Star,
  report: Flag,
};

/** The bell in the top bar: unread count, and the newest notifications in a panel */
export function NotificationBell({ list }: { list: NotificationList }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const panel = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Close on a click outside or on Escape
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !panel.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const go = (n: Notification) => {
    setOpen(false);
    startProgress();
    router.push(n.link);
    if (!n.read_at) start(() => readNotification(n.id));
  };

  const label = list.unread ? `Obavještenja, ${list.unread} nepročitanih` : "Obavještenja";
  return (
    <div ref={panel} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`relative grid size-10 place-items-center border text-navy-500 hover:text-navy-950 ${open ? "border-navy-300 text-navy-950" : "border-navy-100"}`}
      >
        <Bell className="size-5" strokeWidth={1.75} aria-hidden />
        {list.unread > 0 && (
          <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-signal px-1 text-[11px] font-bold text-on-hot tabular-nums">
            {list.unread > 9 ? "9+" : list.unread}
          </span>
        )}
      </button>

      {open && (
        <div className="card absolute right-0 z-40 mt-2 flex max-h-[min(32rem,80vh)] w-[min(24rem,calc(100vw-2rem))] flex-col shadow-xl shadow-navy-950/10">
          <div className="flex items-center justify-between gap-3 border-b border-navy-100 px-4 py-3">
            <p className="font-semibold text-navy-950">Obavještenja</p>
            {list.unread > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() => start(() => readAllNotifications())}
                className="text-sm font-medium text-accent-ink hover:underline disabled:opacity-50"
              >
                Označi sve kao pročitano
              </button>
            )}
          </div>
          {list.items.length ? (
            <ul className="flex flex-col divide-y divide-navy-100 overflow-y-auto">
              {list.items.map((n) => {
                const Icon = ICONS[n.kind] ?? Bell;
                const unread = !n.read_at;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => go(n)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-navy-50 ${unread ? "bg-hot-50/60" : ""}`}
                    >
                      <span className={`grid size-9 shrink-0 place-items-center ${unread ? "bg-hot text-on-hot" : "bg-hot-50 text-hot-ink"}`}>
                        <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${unread ? "font-semibold text-navy-950" : "font-medium text-navy-700"}`}>{n.title}</span>
                        {n.body && <span className="block text-sm text-navy-500">{n.body}</span>}
                        <span className="mt-0.5 block text-xs text-navy-400">{timeAgo(n.created_at)}</span>
                      </span>
                      {unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-hot" aria-label="nepročitano" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-navy-500">Još nema obavještenja. Ovdje stižu nove ponude, prijedlozi, dogovori i ocjene.</p>
          )}
        </div>
      )}
    </div>
  );
}
