"use client";

import { useState } from "react";
import { monthName, type MonthStats } from "@/lib/analytics";
import { formatNumber, plural } from "@/lib/format";
import { ChartTooltip } from "./ChartTooltip";

const HEIGHT = 180;

/** Round the top of the axis up to a clean step: 1, 2 or 5 times a power of ten */
function niceMax(value: number) {
  if (value <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * power >= value)!;
  return step * power;
}

type Measure = "earned_km" | "jobs" | "offers";

/**
 * Money, jobs and offers per month, one measure at a time: the tabs above show each total and pick the bars.
 * Hover or focus a column for all three; the same numbers are in the table below the chart.
 */
export function EarningsChart({ months, label: money = "Zarada" }: { months: MonthStats[]; label?: string }) {
  const [measure, setMeasure] = useState<Measure>("earned_km");
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const measures: { id: Measure; label: string; text: (n: number) => string }[] = [
    { id: "earned_km", label: money, text: (n) => `${formatNumber(n)} KM` },
    { id: "jobs", label: "Poslovi", text: formatNumber },
    { id: "offers", label: "Ponude", text: formatNumber },
  ];
  const top = Math.max(...months.map((m) => m[measure]));
  // Counts get whole ticks: an even top, at least 2
  const max = measure === "earned_km" ? niceMax(top) : Math.max(2, top <= 10 ? top + (top % 2) : niceMax(top));
  const ticks = [0, max / 2, max];

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Šta prikazati" className="grid grid-cols-3 overflow-hidden rounded-xl divide-x divide-navy-100 border border-navy-100">
        {measures.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={measure === m.id}
            onClick={() => setMeasure(m.id)}
            className="flex min-w-0 flex-col gap-0.5 border-b-2 border-b-transparent px-3 py-2.5 text-left transition-colors hover:bg-navy-50 aria-pressed:border-b-accent-500 aria-pressed:bg-navy-50 sm:px-4 sm:py-3"
          >
            <span className="text-xs text-navy-500">{m.label}</span>
            <span className="truncate text-base font-semibold text-navy-950 tabular-nums sm:text-xl">{m.text(months.reduce((sum, x) => sum + x[m.id], 0))}</span>
          </button>
        ))}
      </div>

      <div className="relative flex gap-3" style={{ height: HEIGHT + 28 }}>
        {/* Y axis: three clean ticks */}
        <div className="relative w-10 shrink-0 text-right text-xs text-navy-400 tabular-nums" aria-hidden>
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
          <ul className="absolute inset-x-0 top-0 flex" style={{ height: HEIGHT + 28 }}>
            {months.map((m, i) => (
              <li key={m.month} className="relative flex flex-1 flex-col items-center">
                {/* The hit target is the whole column slot, not just the bar */}
                <button
                  type="button"
                  aria-label={`${monthName(m.month)}: ${formatNumber(m.earned_km)} KM, ${m.jobs} ${plural(m.jobs, "posao", "posla", "poslova")}, ${m.offers} ${plural(m.offers, "ponuda", "ponude", "ponuda")}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className={`flex w-full items-end justify-center transition-colors ${active === i ? "bg-navy-100/60" : ""}`}
                  style={{ height: HEIGHT }}
                >
                  <span
                    className="w-12 max-w-[62%] rounded-t-[4px] bg-accent-500 transition-[height] duration-500 ease-out motion-reduce:transition-none"
                    style={{ height: m[measure] ? Math.max((m[measure] / max) * HEIGHT, 2) : 0 }}
                  />
                </button>
                <span className={`mt-2.5 text-xs ${active === i ? "font-semibold text-navy-950" : "text-navy-500"}`}>{monthName(m.month, true)}</span>
                {active === i && (
                  <ChartTooltip
                    title={monthName(m.month)}
                    rows={measures.map((x) => ({ label: x.label, value: x.text(m[x.id]), marked: x.id === measure }))}
                    className={`top-2 ${i < months.length / 2 ? "left-full" : "right-full"}`}
                  />
                )}
              </li>
            ))}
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
        <caption className="sr-only">{money}, poslovi i ponude po mjesecima</caption>
        <thead className="text-xs text-navy-500">
          <tr className="border-b border-navy-100">
            <th className="py-2 font-medium">Mjesec</th>
            <th className="py-2 text-right font-medium">{money}</th>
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
