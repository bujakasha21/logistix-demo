"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "#i18n";
import { labelClass } from "@/components/ui";
import { msg, type T } from "@/lib/i18n/core";

const MONTHS = ["januar", "februar", "mart", "april", "maj", "juni", "juli", "august", "septembar", "oktobar", "novembar", "decembar"];
const ENGLISH_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = [msg("Po"), msg("Ut"), msg("Sr"), msg("Če"), msg("Pe"), msg("Su"), msg("Ne")];

// Dates are "YYYY-MM-DD" strings in local time, so nothing shifts across time zones
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const monthOf = (t: T, d: Date) => (t.lang === "en" ? ENGLISH_MONTHS : MONTHS)[d.getMonth()];
/** "20. dec" and "20. dec 2026."; English "20 Dec" and "20 Dec 2026" */
const short = (t: T, s: string) => `${parse(s).getDate()}${t.lang === "en" ? "" : "."} ${monthOf(t, parse(s)).slice(0, 3)}`;
const long = (t: T, s: string) => `${short(t, s)} ${parse(s).getFullYear()}${t.lang === "en" ? "" : "."}`;

function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => iso(new Date(year, month, i + 1)))];
}

type Range = { from: string; to: string | null };

export function DateRangeInput({ label, hint, min, defaultValue }: { label: string; hint?: string; min: string; defaultValue?: Range }) {
  const t = useT();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<Range | null>(defaultValue ?? null);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState(() => {
    const d = parse(defaultValue?.from ?? min);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const pick = (day: string) => {
    if (!range || range.to !== null || day < range.from) return setRange({ from: day, to: null });
    setRange({ from: range.from, to: day === range.from ? null : day });
    if (day !== range.from) setOpen(false);
  };

  const quick = (from: string, to: string) => {
    setRange({ from, to });
    setOpen(false);
  };
  const saturday = addDays(min, (6 - parse(min).getDay() + 7) % 7);

  const end = range?.to ?? (range && hover && hover > range.from ? hover : null);
  const shift = (n: number) =>
    setView(({ year, month }) => {
      const d = new Date(year, month + n, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  const canGoBack = view.year * 12 + view.month > parse(min).getFullYear() * 12 + parse(min).getMonth();

  const text = !range
    ? t("Izaberi od – do")
    : range.to
      ? `${short(t, range.from)} – ${long(t, range.to)}`
      : long(t, range.from);

  return (
    <div ref={box} className="relative flex flex-col gap-1">
      <span id={`${id}-label`} className={labelClass}>
        {label}
      </span>
      <button
        type="button"
        aria-labelledby={`${id}-label`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center justify-between border-b py-2.5 text-left text-lg ${open ? "border-accent-500" : "border-navy-200"} ${range ? "text-navy-950" : "text-navy-300"}`}
      >
        {text}
        <CalendarDays className="size-5 text-navy-400" strokeWidth={1.5} aria-hidden />
      </button>
      {hint && <p className="text-sm text-navy-400">{hint}</p>}
      <input type="hidden" name="transport_date" value={range?.from ?? ""} />
      <input type="hidden" name="transport_date_to" value={range?.to ?? ""} />

      {open && (
        <div className="absolute top-full left-0 z-20 mt-2 w-full min-w-[19rem] rounded-xl bg-surface p-4 shadow-card ring-1 ring-navy-100 sm:w-auto sm:p-5">
          <div className="mb-4 flex flex-wrap gap-2">
            {[
              { label: t("Što prije"), from: min, to: addDays(min, 2) },
              { label: t("Ovaj vikend"), from: saturday, to: addDays(saturday, 1) },
              { label: t("Sljedećih 7 dana"), from: min, to: addDays(min, 6) },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => quick(q.from, q.to)}
                className="rounded-full bg-navy-50 px-3 py-1.5 text-sm font-medium text-navy-700 hover:text-navy-950"
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="flex gap-8">
            {[0, 1].map((n) => {
              const d = new Date(view.year, view.month + n, 1);
              return (
                <div key={n} className={n === 1 ? "hidden sm:block" : ""}>
                  <div className="mb-3 flex h-8 items-center justify-between">
                    {n === 0 ? (
                      <button type="button" onClick={() => shift(-1)} disabled={!canGoBack} aria-label={t("Prethodni mjesec")} className="rounded-full grid size-8 place-items-center text-navy-500 hover:bg-navy-50 disabled:opacity-30">
                        <ChevronLeft className="size-4" />
                      </button>
                    ) : (
                      <span className="size-8" />
                    )}
                    <p className="text-sm font-semibold text-navy-950 capitalize">
                      {monthOf(t, d)} {d.getFullYear()}
                    </p>
                    <button
                      type="button"
                      onClick={() => shift(1)}
                      aria-label={t("Sljedeći mjesec")}
                      className={`rounded-full grid size-8 place-items-center text-navy-500 hover:bg-navy-50 ${n === 0 ? "sm:invisible" : ""}`}
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-7 text-center text-xs text-navy-400">
                    {DAYS.map((day) => (
                      <span key={day} className="pb-2">
                        {t(day)}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-y-1" onMouseLeave={() => setHover(null)}>
                    {monthDays(d.getFullYear(), d.getMonth()).map((day, i) => {
                      if (!day) return <span key={`e${i}`} />;
                      const past = day < min;
                      const edge = day === range?.from || day === end;
                      const inside = range && end && day > range.from && day < end;
                      return (
                        <span key={day} className={`flex justify-center ${inside ? "bg-navy-50" : ""} ${day === range?.from && end ? "rounded-l-full bg-navy-50" : ""} ${day === end && range ? "rounded-r-full bg-navy-50" : ""}`}>
                          <button
                            type="button"
                            disabled={past}
                            onClick={() => pick(day)}
                            onMouseEnter={() => setHover(day)}
                            aria-pressed={edge}
                            aria-label={long(t, day)}
                            className={`size-9 text-sm tabular-nums transition-colors disabled:text-navy-200 ${
                              edge ? "bg-accent-500 font-semibold text-white" : "text-navy-800 hover:bg-navy-100"
                            } ${day === min && !edge ? "font-semibold text-accent-ink" : ""}`}
                          >
                            {parse(day).getDate()}
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between text-sm">
            <p className="text-navy-500">{range && !range.to ? t("Izaberi i krajnji dan ili zatvori") : " "}</p>
            <div className="flex gap-4">
              {range && (
                <button type="button" onClick={() => setRange(null)} className="font-medium text-navy-500 hover:text-navy-950">
                  {t("Očisti")}
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} className="font-semibold text-navy-950">
                {t("Gotovo")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
