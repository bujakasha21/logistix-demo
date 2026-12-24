import type { ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { useT } from "#i18n";
import { Button } from "@/components/ui";

/** Text in the middle of a hairline: a new day */
export function DayLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center gap-4 py-4 text-xs font-medium text-navy-500 first:pt-0">
      <span className="h-px flex-1 bg-navy-100" aria-hidden />
      {children}
      <span className="h-px flex-1 bg-navy-100" aria-hidden />
    </li>
  );
}

/** `photo`: whose it is, beside the last bubble of their block; without `note` the next bubble belongs to the same block */
export function Bubble({ mine, body, note, follows = false, photo, images = [] }: { mine: boolean; body: string | null; note?: string; follows?: boolean; photo?: ReactNode; images?: string[] }) {
  const t = useT();
  return (
    <li className={`flex max-w-[85%] gap-2.5 sm:max-w-[75%] ${follows ? "pt-1" : "pt-3"} ${mine ? "self-end" : "self-start"}`}>
      {!mine && <span className="w-7 shrink-0 self-end pb-5">{note && photo}</span>}
      <div className={`flex min-w-0 flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
        {images.length > 0 && (
          <div className={`flex flex-wrap gap-1 ${mine ? "justify-end" : ""}`}>
            {images.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className="block size-32 overflow-hidden rounded-[1.125rem] bg-navy-100 hover:opacity-90">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={t("Poslana slika {n}", { n: i + 1 })} className="size-full object-cover" />
              </a>
            ))}
          </div>
        )}
        {body && <p className={`max-w-full rounded-[1.125rem] px-4 py-2.5 wrap-anywhere whitespace-pre-line ${mine ? "bg-accent-500 text-white" : "bg-navy-100 text-navy-950"}`}>{body}</p>}
        {note && <span className="px-1 text-xs text-navy-500 tabular-nums">{note}</span>}
      </div>
    </li>
  );
}

/** One rounded box: the text on top, under it the actions (`children`) and the round send button; without actions all in one row */
export function Composer({
  body,
  onChange,
  onSend,
  ready = Boolean(body.trim()),
  children,
}: {
  body: string;
  onChange: (body: string) => void;
  onSend: () => void;
  /** Whether there is something to send; by default any text */
  ready?: boolean;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <form
      className={`flex gap-1 rounded-[1.5rem] ${children ? "flex-col" : "items-end"} border border-navy-200 bg-navy-50 p-2 transition-colors focus-within:border-accent-500`}
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      <label htmlFor="message" className="sr-only">
        {t("Poruka")}
      </label>
      <textarea
        id="message"
        rows={1}
        value={body}
        maxLength={2000}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Enter sends, Shift+Enter starts a new line
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        placeholder={t("Napiši poruku")}
        className="field-sizing-content max-h-32 min-h-10 w-full min-w-0 resize-none bg-transparent px-3 py-2 text-base text-navy-950 placeholder:text-navy-500"
      />
      <div className="flex items-center gap-2">
        {children}
        <Button type="submit" disabled={!ready} aria-label={t("Pošalji poruku")} className="ml-auto size-9 shrink-0 rounded-full! p-0!">
          <ArrowUp className="size-[18px]" aria-hidden />
        </Button>
      </div>
    </form>
  );
}
