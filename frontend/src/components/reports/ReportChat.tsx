"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { ImagePlus, X } from "lucide-react";
import { useT } from "#i18n";
import { Avatar } from "@/components/dashboard/Avatar";
import { Bubble, Composer, DayLine } from "@/components/messages/parts";
import { Alert } from "@/components/ui";
import { clock, dayLabel, dayOf } from "@/lib/messages";
import type { ReportMessage } from "@/lib/reports";
import { MAX_PHOTOS } from "@/lib/requests";
import { usePhotos } from "@/lib/use-photos";

// New messages show up within this time while the page is open
const POLL_MS = 10000;

/**
 * Conversation between the admin and one person about a report, with photos as evidence.
 * `quick`: ready-made questions that go into the text field; `closed`: shown instead of it.
 */
export function ReportChat({
  messages,
  viewer,
  otherName,
  empty,
  quick = [],
  closed,
  onSend,
}: {
  messages: ReportMessage[];
  viewer: "admin" | "user";
  otherName: string;
  empty: string;
  quick?: { label: string; text: string }[];
  closed?: string;
  onSend: (body: string, photos: string[]) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const { photos, uploading, error: photoError, add, remove, clear } = usePhotos("/api/report-photo");
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const last = messages.at(-1)?.id;
  const ready = !pending && !uploading && Boolean(draft.trim() || photos.length);

  useEffect(() => {
    if (closed) return;
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [router, closed]);

  useEffect(() => {
    list.current!.scrollTop = list.current!.scrollHeight;
  }, [last]);

  const send = () => {
    if (!ready) return;
    start(async () => {
      const result = await onSend(draft.trim(), photos);
      setError(result.error ?? "");
      if (result.error) return;
      setDraft("");
      clear();
    });
  };

  return (
    <div className="flex flex-col">
      <div ref={list} className="max-h-[26rem] overflow-y-auto overscroll-contain p-4 sm:p-5">
        {messages.length ? (
          <ol className="flex flex-col" aria-label={t("Poruke")}>
            {messages.map((m, i) => (
              <Fragment key={m.id}>
                {(i === 0 || dayOf(messages[i - 1].created_at) !== dayOf(m.created_at)) && <DayLine>{dayLabel(t, m.created_at)}</DayLine>}
                <Bubble mine={m.from_admin === (viewer === "admin")} body={m.body} images={m.photos} note={clock(m.created_at)} photo={<Avatar name={otherName} image={null} size={28} />} />
              </Fragment>
            ))}
          </ol>
        ) : (
          <p className="max-w-xl py-2 text-navy-500">{empty}</p>
        )}
      </div>
      <div className="flex flex-col gap-3 p-3 pt-0 sm:px-5 sm:pb-5">
        {(error || photoError) && <Alert>{error || photoError}</Alert>}
        {closed ? (
          <p className="py-1 text-sm text-navy-500">{closed}</p>
        ) : (
          <>
            {quick.length > 0 && !draft && (
              <div className="flex flex-wrap gap-2">
                {quick.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => setDraft(q.text)}
                    className="rounded-full border border-navy-200 px-3.5 py-1.5 text-sm font-medium text-navy-700 transition-colors hover:border-accent-500 hover:text-accent-ink"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            )}
            {photos.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label={t("Slike uz poruku")}>
                {photos.map((url) => (
                  <li key={url} className="relative size-20 overflow-hidden rounded-[0.875rem] bg-navy-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="size-full object-cover" />
                    <button type="button" onClick={() => remove(url)} aria-label={t("Ukloni sliku")} className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-navy-950/70 text-white hover:bg-navy-950">
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Composer body={draft} onChange={setDraft} onSend={send} ready={ready}>
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={uploading || photos.length >= MAX_PHOTOS}
                className="flex h-9 items-center gap-2 px-3 text-sm font-semibold text-navy-600 transition-colors hover:text-icon-hover disabled:opacity-50"
              >
                <ImagePlus className="size-[18px]" strokeWidth={1.75} aria-hidden />
                {t(uploading ? "Dodajem sliku" : "Dodaj slike")}
              </button>
            </Composer>
            <input
              ref={input}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              aria-label={t("Slike uz poruku")}
              className="sr-only"
              tabIndex={-1}
              onChange={async (e) => {
                const field = e.currentTarget;
                if (field.files?.length) await add(field.files);
                field.value = "";
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
