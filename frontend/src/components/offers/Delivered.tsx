"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "#i18n";
import { ButtonLink } from "@/components/ui";
import { deliveredAt, type Offer } from "@/lib/offers";
import type { Reward } from "@/lib/xp";

// Just finished: the page moves to the confirmation by itself
const FRESH_MS = 60_000;
const COUNT_MS = 900;
// The points start when the text is in (.done in globals.css)
const COUNT_AFTER_MS = 1500;

/**
 * The end of a job, for either side. When it comes into view the circle and the check draw
 * themselves, short lines fly out, the text rises and the points count up.
 */
export function Delivered({ offer, reward, text, link }: { offer: Offer; reward: Reward; text: string; link: { href: string; label: string } }) {
  const t = useT();
  const card = useRef<HTMLElement>(null);
  const [play, setPlay] = useState(false);
  const at = deliveredAt(offer);
  const { gained, before, after } = reward;
  const levelUp = after.level > before.level;

  useEffect(() => {
    const element = card.current!;
    if (at && Date.now() - Date.parse(at) < FRESH_MS) element.scrollIntoView({ block: "center", behavior: "smooth" });
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setPlay(true);
        watch.disconnect();
      },
      { threshold: 0.5 },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [at]);

  return (
    <article ref={card} className={`done card flex flex-col items-center gap-5 px-5 py-10 text-center sm:py-12 ${play ? "play" : ""}`}>
      <svg viewBox="0 0 120 120" className="-mb-3 size-32" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M60 15V5" pathLength={1} transform={`rotate(${i * 30} 60 60)`} className={`ray ${i % 2 ? "stroke-hot" : "stroke-accent-400"}`} strokeWidth={3} />
        ))}
        <circle cx={60} cy={60} r={36} pathLength={1} transform="rotate(-90 60 60)" className="ring stroke-accent-ink" strokeWidth={4} />
        <path d="M45 61l10 10 20-21" pathLength={1} className="tick stroke-accent-ink" strokeWidth={5} />
      </svg>
      <div className="flex flex-col gap-1">
        <h2 className="rise text-2xl font-semibold text-navy-950 [--at:1.05s]">{t("Roba je istovarena")}</h2>
        <p className="rise text-navy-700 [--at:1.17s]">
          {offer.request.pickup_city} → {offer.request.dropoff_city}
          {at && <span className="tabular-nums">, {t.dayTime(at)}</span>}
        </p>
      </div>
      <div className="rise flex w-full max-w-xs flex-col gap-2 [--at:1.35s]">
        <p className="text-3xl font-bold text-hot-ink tabular-nums">
          <span className="sr-only">+{gained} XP</span>
          <span aria-hidden>
            +<Count to={gained} play={play} /> XP
          </span>
        </p>
        <span className="block h-2 overflow-hidden rounded-full bg-navy-100" aria-hidden>
          {/* A new level starts its bar from empty */}
          <span className="bar block h-full rounded-full bg-hot" style={{ "--from": levelUp ? 0 : before.progress, "--to": after.progress } as React.CSSProperties} />
        </span>
        <p className="text-sm text-navy-600 tabular-nums">
          {levelUp ? (
            <>
              <strong className="text-navy-950">{t("Novi nivo: {n}!", { n: after.level })} </strong>
              {t("Još {xp} XP do nivoa {n}", { xp: after.missing, n: after.level + 1 })}
            </>
          ) : (
            t("Nivo {level}, još {xp} XP do nivoa {n}", { level: after.level, xp: after.missing, n: after.level + 1 })
          )}
        </p>
      </div>
      <p className="rise max-w-md text-sm text-navy-500 [--at:1.55s]">{text}</p>
      <div className="rise [--at:1.7s]">
        <ButtonLink href={link.href} variant="quiet" className="px-6">
          {link.label}
        </ButtonLink>
      </div>
    </article>
  );
}

/** Counts from zero, fast and then slower */
function Count({ to, play }: { to: number; play: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!play) return;
    const wait = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : COUNT_AFTER_MS;
    const length = wait ? COUNT_MS : 1;
    let frame = 0;
    const timer = setTimeout(() => {
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - start) / length);
        setShown(Math.round(to * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, wait);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [play, to]);
  return shown;
}
