import { useT } from "#i18n";
import { BIH_CITIES, BIH_OUTLINE, BIH_VIEWBOX } from "@/lib/bih-map";

/**
 * BiH as a dark graphite shape (in both modes) with its cities as light dots that softly blink, each
 * on its own rhythm. Pure SVG, no client JavaScript; the blinking stops with reduced motion.
 * Data: src/lib/bih-map.ts (built by scripts/bih_map.py).
 */
export function BihMap({ className = "" }: { className?: string }) {
  const t = useT();
  const { width, height } = BIH_VIEWBOX;
  return (
    <svg
      viewBox={`-40 -30 ${width + 80} ${height + 60}`}
      className={`on-brand ${className}`}
      role="img"
      aria-label={t("Mapa Bosne i Hercegovine sa gradovima: {cities}", {
        cities: BIH_CITIES.filter((c) => c.major)
          .map((c) => c.name)
          .join(", "),
      })}
    >
      {/* The light edge keeps the shape visible on the dark page background in dark mode */}
      <path d={BIH_OUTLINE} className="fill-brand" stroke="white" strokeOpacity={0.18} strokeWidth={2} strokeLinejoin="round" />

      {/* Durations and delays differ per dot (golden-ratio steps), so they never blink in step */}
      {BIH_CITIES.map((c, i) => (
        <circle
          key={c.name}
          cx={c.x}
          cy={c.y}
          r={c.major ? 8 : 5}
          className={`animate-blink motion-reduce:animate-none ${c.major ? "fill-white" : "fill-navy-300"}`}
          style={{ animationDuration: `${2.4 + ((i * 0.618) % 1) * 2.2}s`, animationDelay: `${-((i * 1.618) % 4)}s` }}
        >
          <title>{c.name}</title>
        </circle>
      ))}
    </svg>
  );
}
