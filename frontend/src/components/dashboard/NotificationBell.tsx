"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, CalendarCheck, CalendarClock, Flag, Gavel, Handshake, Lock, MessageSquareText, Navigation, Star, TriangleAlert, Truck, X, XCircle, type LucideIcon } from "lucide-react";
import { useT } from "#i18n";
import { readAllNotifications } from "@/app/dashboard/notification-actions";
import { startProgress } from "@/components/loading/ProgressLine";
import { turnPushOn, usePush, type PushSetup } from "@/lib/push";
import { timeAgo, type Notification, type NotificationKind, type NotificationList } from "@/lib/notifications";

const ICONS: Record<NotificationKind, LucideIcon> = {
  new_ride: Truck,
  offer_new: Handshake,
  private_request: Lock,
  proposal: MessageSquareText,
  agreed: CalendarCheck,
  tracking: Navigation,
  problem: TriangleAlert,
  outbid: Gavel,
  offer_rejected: XCircle,
  tomorrow: CalendarClock,
  rate_job: Star,
  review: Star,
  report: Flag,
  report_message: MessageSquareText,
  report_closed: Flag,
};

/** The bell in the top bar: unread count, and the newest notifications in a panel */
export function NotificationBell({ list, push }: { list: NotificationList; push: PushSetup | null }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const [turningOn, turnOn] = useTransition();
  const device = usePush(push);
  // Opening the bell reads everything: the count goes out at once, the server hears about it in the background
  const [seenId, setSeenId] = useState<number | null>(null);
  // What was new when the panel opened stays marked while it is open
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const count = seenId === null ? list.unread : list.items.filter((n) => !n.read_at && n.id > seenId).length;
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
    // The full-screen list on a phone: the page behind it must not scroll
    if (window.matchMedia("(max-width: 639px)").matches) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const toggle = () => {
    setOpen((o) => !o);
    if (open || !count) return;
    setFresh(new Set(list.items.filter((n) => !n.read_at && n.id > (seenId ?? 0)).map((n) => n.id)));
    setSeenId(Math.max(0, ...list.items.map((n) => n.id)));
    start(() => readAllNotifications());
  };

  const go = (n: Notification) => {
    setOpen(false);
    startProgress();
    router.push(n.link);
  };

  const label = count ? t("Obavještenja, {n} nepročitanih", { n: count }) : t("Obavještenja");
  return (
    <div ref={panel} className="sm:relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`relative grid size-10 place-items-center transition-colors hover:text-icon-hover ${open ? "text-icon-hover" : "text-navy-500"}`}
      >
        <Bell className="size-5" strokeWidth={1.75} aria-hidden />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-signal px-1 text-[11px] font-bold text-on-hot tabular-nums">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        // On a phone the whole screen under the top bar (placed against the sticky header); from sm a panel under the bell
        <div className="absolute inset-x-0 top-full z-40 flex h-[calc(100dvh-4.5rem-1px)] flex-col bg-card sm:right-0 sm:left-auto sm:mt-2 sm:h-auto sm:max-h-[min(32rem,80vh)] sm:w-96 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-navy-100 sm:shadow-xl sm:shadow-navy-950/10">
          <div className="flex items-center justify-between border-b border-navy-100 py-1 pr-2 pl-5 sm:py-3 sm:pl-4">
            <p className="text-lg font-semibold text-navy-950 sm:text-base">{t("Obavještenja")}</p>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("Zatvori obavještenja")} className="grid size-11 place-items-center text-navy-500 hover:text-navy-950 sm:hidden">
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          {list.items.length ? (
            <ul className="flex flex-col divide-y divide-navy-100 overflow-y-auto overscroll-contain">
              {list.items.map((n) => {
                const Icon = ICONS[n.kind] ?? Bell;
                const unread = fresh.has(n.id);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => go(n)}
                      className={`flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-navy-50 sm:px-4 sm:py-3 ${unread ? "bg-hot-50/60" : ""}`}
                    >
                      <Icon className="mt-0.5 size-5 shrink-0 text-hot-ink" strokeWidth={1.75} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${unread ? "font-semibold text-navy-950" : "font-medium text-navy-700"}`}>{n.title}</span>
                        {n.body && <span className="block text-sm text-navy-500">{n.body}</span>}
                        <span className="mt-0.5 block text-xs text-navy-400">{timeAgo(t, n.created_at)}</span>
                      </span>
                      {unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-hot" aria-label={t("novo")} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-navy-500">{t("Još nema obavještenja. Ovdje stižu nove ture, ponude, prijedlozi, dogovori i ocjene.")}</p>
          )}
          {push && device === "off" && (
            <button
              type="button"
              disabled={turningOn}
              onClick={() => turnOn(async () => void (await turnPushOn(push, { title: t("Obavještenja su uključena"), body: t("Ovako će stizati nove ponude, poruke i dogovori.") })))}
              className="mt-auto flex shrink-0 items-center gap-3 border-t border-navy-100 px-5 py-3.5 text-left text-sm font-medium text-accent-ink hover:bg-navy-50 disabled:opacity-60 sm:px-4 sm:py-3"
            >
              <BellRing className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
              {t("Uključi obavještenja na ovom uređaju")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
