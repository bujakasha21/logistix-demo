"use client";

import { useState } from "react";
import { monthName, type MonthStats } from "@/lib/analytics";
import { formatNumber, plural } from "@/lib/format";

const HEIGHT = 180;

/** Round the top of the axis up to a clean step: 1, 2 or 5 times a power of ten */
function niceMax(value: number) {
  if (value <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * power >= value)!;
  return step * power;
}

/**
 * Earnings per month: one series, so one color and no legend. Hover or focus a column for
 * the month's jobs and offers; the same numbers are in the table below the chart.
 */
export function EarningsChart({ months, label: measure = "Zarada" }: { months: MonthStats[]; label?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = niceMax(Math.max(...months.map((m) => m.earned_km)));
  const best = months.reduce((top, m, i) => (m.earned_km > months[top].earned_km ? i : top), 0);
  const ticks = [0, max / 2, max];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex gap-3" style={{ height: HEIGHT + 24 }}>
        {/* Y axis: three clean ticks */}
        <div className="relative w-12 shrink-0 text-right text-xs text-navy-400 tabular-nums" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: HEIGHT - (t / max) * HEIGHT }}>
              {formatNumber(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 h-px bg-navy-100" style={{ top: HEIGHT - (t / max) * HEIGHT }} aria-hidden />
          ))}
          <ul className="absolute inset-x-0 top-0 flex" style={{ height: HEIGHT + 24 }}>
            {months.map((m, i) => {
              const h = (m.earned_km / max) * HEIGHT;
              const label = `${monthName(m.month)}: ${formatNumber(m.earned_km)} KM, ${m.jobs} ${plural(m.jobs, "posao", "posla", "poslova")}, ${m.offers} ${plural(m.offers, "ponuda", "ponude", "ponuda")}`;
              return (
                <li key={m.month} className="relative flex flex-1 flex-col items-center">
                  {/* The hit target is the whole column slot, not just the bar */}
                  <button
                    type="button"
                    aria-label={label}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    className="relative flex w-full flex-col items-center justify-end outline-none"
                    style={{ height: HEIGHT }}
                  >
                    {(i === best || active === i) && m.earned_km > 0 && (
                      <span className="mb-1 text-xs font-semibold text-navy-950 tabular-nums">{formatNumber(m.earned_km)}</span>
                    )}
                    <span
                      className={`w-6 max-w-[60%] rounded-t-md transition-colors ${active === null || active === i ? "bg-accent-500" : "bg-accent-500/35"}`}
                      style={{ height: Math.max(h, m.earned_km ? 2 : 0) }}
                    />
                  </button>
                  <span className={`mt-2 text-xs ${active === i ? "font-semibold text-navy-950" : "text-navy-500"}`}>{monthName(m.month, true)}</span>
                  {active === i && (
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full z-10 mb-2 w-max border border-navy-100 bg-surface px-3 py-2 text-left text-xs text-navy-700"
                    >
                      <p className="font-semibold text-navy-950 capitalize">{monthName(m.month)}</p>
                      <p className="tabular-nums">
                        {measure}: <strong className="text-navy-950">{formatNumber(m.earned_km)} KM</strong>
                      </p>
                      <p className="tabular-nums">Odrađeno poslova: {m.jobs}</p>
                      <p className="tabular-nums">Poslano ponuda: {m.offers}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setTable((t) => !t)}
        aria-expanded={table}
        className="self-start text-xs font-medium text-navy-500 underline decoration-navy-200 underline-offset-4 hover:text-navy-950"
      >
        {table ? "Sakrij tabelu" : "Prikaži kao tabelu"}
      </button>
      <table className={table ? "w-full text-left text-sm" : "sr-only"}>
        <caption className="sr-only">{measure}, poslovi i ponude po mjesecima</caption>
        <thead className="text-xs text-navy-500">
          <tr className="border-b border-navy-100">
            <th className="py-2 font-medium">Mjesec</th>
            <th className="py-2 text-right font-medium">{measure}</th>
            <th className="py-2 text-right font-medium">Poslova</th>
            <th className="py-2 text-right font-medium">Ponuda</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {months.map((m) => (
            <tr key={m.month} className="border-b border-navy-50">
              <td className="py-2 capitalize">{monthName(m.month)}</td>
              <td className="py-2 text-right">{formatNumber(m.earned_km)} KM</td>
              <td className="py-2 text-right">{m.jobs}</td>
              <td className="py-2 text-right">{m.offers}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
