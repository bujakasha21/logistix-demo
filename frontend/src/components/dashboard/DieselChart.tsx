"use client";

import { useState } from "react";
import { formatDate } from "@/lib/requests";
import { ChartTooltip } from "./ChartTooltip";

const HEIGHT = 96;
const money = (value: number) => value.toFixed(2).replace(".", ",");

/** Diesel price over the days we have read it. A line, not a filled area, because the axis does not start at zero */
export function DieselChart({ history }: { history: [string, string][] }) {
  const [active, setActive] = useState<number | null>(null);
  const points = history.map(([day, price]) => ({ day, price: Number(price) }));
  if (points.length < 3) return null;
  const prices = points.map((p) => p.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  // At least 0,10 KM of height, so a change of one fening does not look like a jump
  const pad = Math.max(0.05 - (high - low) / 2, (high - low) * 0.15);
  // Placed by date, because not every day has a reading
  const times = points.map((p) => Date.parse(p.day));
  const x = (i: number) => ((times[i] - times[0]) / (times[times.length - 1] - times[0])) * 100;
  const y = (price: number) => (1 - (price - low + pad) / (high - low + 2 * pad)) * HEIGHT;
  const shown = active === null ? null : points[active];

  return (
    <figure className="flex flex-col gap-2">
      <div
        className="relative"
        style={{ height: HEIGHT }}
        role="img"
        aria-label={`Dizel od ${formatDate(points[0].day)} do ${formatDate(points[points.length - 1].day)}: najniže ${money(low)}, najviše ${money(high)} KM po litru`}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const at = ((e.clientX - box.left) / box.width) * 100;
          setActive(points.reduce((near, _, i) => (Math.abs(x(i) - at) < Math.abs(x(near) - at) ? i : near), 0));
        }}
        onPointerLeave={() => setActive(null)}
      >
        {[0, 0.5, 1].map((t) => (
          <span key={t} className="absolute inset-x-0 h-px bg-navy-100" style={{ top: t * HEIGHT }} />
        ))}
        <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible text-accent-500" aria-hidden>
          <polyline points={points.map((p, i) => `${x(i)},${y(p.price)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {shown && (
          <>
            <span className="absolute inset-y-0 w-px bg-navy-200" style={{ left: `${x(active!)}%` }} />
            <span className="absolute size-2.5 -translate-1/2 rounded-full bg-accent-500 ring-2 ring-card" style={{ left: `${x(active!)}%`, top: y(shown.price) }} />
            <ChartTooltip
              title={formatDate(shown.day)}
              rows={[{ label: "Dizel", value: `${money(shown.price)} KM`, marked: true }]}
              className="bottom-full mb-2"
              style={x(active!) > 50 ? { right: `${100 - x(active!)}%` } : { left: `${x(active!)}%` }}
            />
          </>
        )}
      </div>
      <figcaption className="flex justify-between text-xs text-navy-500 tabular-nums">
        <span>{formatDate(points[0].day)}</span>
        <span>{formatDate(points[points.length - 1].day)}</span>
      </figcaption>
    </figure>
  );
}
