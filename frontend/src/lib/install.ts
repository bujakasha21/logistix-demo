"use client";

import { useSyncExternalStore } from "react";

/** Chrome's own event, not in the DOM types */
type InstallPrompt = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };

let waiting: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const set = (next: InstallPrompt | null) => {
  waiting = next;
  listeners.forEach((run) => run());
};

// The event comes once, early on whichever page is opened first, so it is caught as soon as this file loads
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    set(e as InstallPrompt);
  });
  window.addEventListener("appinstalled", () => set(null));
}

export type InstallState = "unknown" | "installed" | "prompt" | "ios" | "manual";

const subscribe = (run: () => void) => {
  listeners.add(run);
  return () => listeners.delete(run);
};
const read = (): InstallState => {
  if (window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone)) return "installed";
  if (waiting) return "prompt";
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : "manual";
};

export const useInstallState = () => useSyncExternalStore(subscribe, read, () => "unknown" as const);

/** Opens the browser's question; a prompt can be used only once */
export async function install() {
  const prompt = waiting;
  set(null);
  await prompt?.prompt();
}
