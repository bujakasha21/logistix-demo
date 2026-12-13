"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
};
const isDark = () => document.documentElement.classList.contains("dark");

/** Switches light/dark and remembers the choice in a cookie that the root layout reads */
export function ThemeToggle({ onDark = false }: { onDark?: boolean }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const toggle = () => {
    const next = !isDark();
    document.documentElement.classList.toggle("dark", next);
    // Read by the root layout on the next request; a year, for the whole site
    document.cookie = `theme=${next ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  };
  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Svijetla tema" : "Tamna tema"}
      title={dark ? "Svijetla tema" : "Tamna tema"}
      className={`grid size-10 place-items-center transition-colors ${
        onDark ? "text-navy-200 hover:bg-white/10 hover:text-white" : "text-navy-500 hover:bg-navy-50 hover:text-navy-950"
      }`}
    >
      <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
    </button>
  );
}
