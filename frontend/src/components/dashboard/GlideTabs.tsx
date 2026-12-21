"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

export type GlideTab = {
  id: string;
  href: string;
  label: string;
  count: number;
  panel: ReactNode;
};

const EASE = "cubic-bezier(.3,.7,.3,1)";

/**
 * Tabs in one rounded bar; the blue pill slides to the chosen one: the edge in the direction
 * of travel moves first and the other catches up. On a phone the bar scrolls sideways.
 * Every panel is already on the page, so a click only swaps which one shows and updates the
 * address (?param=id), without loading the page again.
 */
export function GlideTabs({
  tabs,
  label,
  param,
}: {
  tabs: GlideTab[];
  label: string;
  param: string;
}) {
  const bar = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const shown = useRef<number | null>(null);
  // The address is the source of truth: pushState updates useSearchParams, back/forward work too
  const chosen = useSearchParams().get(param);
  const active = Math.max(
    0,
    tabs.findIndex((t) => t.id === chosen),
  );

  useLayoutEffect(() => {
    const p = pill.current!;
    const to = links.current[active]!;
    const set = (left: number, right: number, seconds: number) => {
      p.style.transition = seconds
        ? `left ${seconds}s ${EASE}, width ${seconds}s ${EASE}`
        : "none";
      p.style.left = `${left}px`;
      p.style.width = `${right - left}px`;
    };
    const target = {
      left: to.offsetLeft,
      right: to.offsetLeft + to.offsetWidth,
    };
    const from = shown.current === null ? null : links.current[shown.current];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!from || from === to || still) set(target.left, target.right, 0);
    else {
      const was = {
        left: from.offsetLeft,
        right: from.offsetLeft + from.offsetWidth,
      };
      if (target.left > was.left) set(was.left, target.right, 0.22);
      else set(target.left, was.right, 0.22);
      timer = setTimeout(() => set(target.left, target.right, 0.28), 140);
    }
    // Bring the chosen tab into view when the bar scrolls
    const b = bar.current!;
    if (from)
      b.scrollTo({
        left: Math.max(0, to.offsetLeft - (b.clientWidth - to.offsetWidth) / 2),
      });
    shown.current = active;
    return () => clearTimeout(timer);
  }, [active]);

  // Fade the side that has more tabs, and nudge the bar once so it is clear it scrolls
  useLayoutEffect(() => {
    const b = bar.current!;
    const edges = () => {
      b.classList.toggle("more-left", b.scrollLeft > 4);
      b.classList.toggle(
        "more-right",
        b.scrollLeft + b.clientWidth < b.scrollWidth - 4,
      );
    };
    edges();
    b.addEventListener("scroll", edges, { passive: true });
    addEventListener("resize", edges);
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (
      b.scrollWidth > b.clientWidth &&
      b.scrollLeft === 0 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      timers.push(
        setTimeout(() => b.scrollTo({ left: 48 }), 700),
        setTimeout(() => b.scrollTo({ left: 0 }), 1300),
      );
    }
    return () => {
      b.removeEventListener("scroll", edges);
      removeEventListener("resize", edges);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <>
      <nav
        ref={bar}
        aria-label={label}
        className="tabs-scroll relative mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-navy-100 bg-card p-1.5"
      >
        <span
          ref={pill}
          className="absolute top-1.5 bottom-1.5 left-0 w-0 rounded-full bg-deep"
          aria-hidden
        />
        {tabs.map((tab, i) => (
          <Link
            key={tab.href}
            ref={(el) => {
              links.current[i] = el;
            }}
            href={tab.href}
          data-no-progress
            aria-current={i === active ? "page" : undefined}
            onClick={(e) => {
              // A plain click switches in place; ctrl/cmd-click still opens a new tab
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
                return;
              e.preventDefault();
              if (i !== active) window.history.pushState(null, "", tab.href);
            }}
            className="group relative z-[1] flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[0.8125rem] font-semibold whitespace-nowrap text-navy-600 transition-colors duration-200 hover:text-navy-950 aria-[current=page]:text-white sm:px-4.5 sm:py-2.5 sm:text-sm"
          >
            {tab.label}
            <span className="min-w-6 rounded-full bg-navy-50 px-2 py-0.5 text-center text-xs font-semibold text-navy-600 tabular-nums transition-colors duration-200 group-aria-[current=page]:bg-white/20 group-aria-[current=page]:text-white">
              {tab.count}
            </span>
          </Link>
        ))}
      </nav>
      {tabs.map((tab, i) => (
        <div key={tab.id} hidden={i !== active}>
          {tab.panel}
        </div>
      ))}
    </>
  );
}
