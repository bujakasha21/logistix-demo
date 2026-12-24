"use client";

// In the root layout, so the browser's offer to install is caught on any page (shown on the profile)
import "@/lib/install";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useT } from "#i18n";

const START = "logistix:navigate";

/** For navigation that does not start with a click on a link (router.push, window.location) */
export const startProgress = () => window.dispatchEvent(new Event(START));

/** The link a click leads to, if it opens another page of ours in this tab */
function isPageChange(e: MouseEvent) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const link = (e.target as Element).closest?.("a");
  // data-no-progress: links that switch the view in place (tabs), nothing loads
  if (!link?.href || link.target === "_blank" || link.hasAttribute("download") || link.hasAttribute("data-no-progress")) return false;
  const to = new URL(link.href);
  return to.origin === location.origin && to.pathname + to.search !== location.pathname + location.search;
}

function Line() {
  const t = useT();
  const url = `${usePathname()}?${useSearchParams()}`;
  // The page the navigation started from: while we are still on it the line fills, once the address changes it completes
  const [run, setRun] = useState<{ id: number; from: string } | null>(null);

  useEffect(() => {
    const start = () => setRun((last) => ({ id: (last?.id ?? 0) + 1, from: url }));
    const click = (e: MouseEvent) => isPageChange(e) && start();
    const submit = (e: SubmitEvent) => (e.target as HTMLElement).hasAttribute("data-progress") && start();
    // Capture: before Link prevents the browser's own navigation
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    window.addEventListener(START, start);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
      window.removeEventListener(START, start);
    };
  }, [url]);

  // A navigation that leads back to the same page never changes the address
  useEffect(() => {
    if (!run) return;
    const timer = setTimeout(() => setRun(null), 15_000);
    return () => clearTimeout(timer);
  }, [run]);

  if (!run) return null;
  const done = run.from !== url;
  return (
    <div
      key={run.id}
      role="progressbar"
      aria-label={t("Učitavanje")}
      className={`progress-line fixed inset-x-0 top-0 z-50 h-px bg-hot ${done ? "is-done" : ""}`}
      onTransitionEnd={(e) => e.propertyName === "opacity" && setRun(null)}
    />
  );
}

/** The orange line on top of the page that fills while the next page is loading */
export function ProgressLine() {
  return (
    <Suspense>
      <Line />
    </Suspense>
  );
}
