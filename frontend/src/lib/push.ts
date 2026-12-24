"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isDeviceOn, removeDevice, saveDevice } from "@/app/dashboard/push-actions";

/** Notifications of this browser, also while LogistiX is closed (public/sw.js shows them) */
export type PushState =
  | "unknown"
  /** iPhone: only once LogistiX is on the home screen */
  | "install"
  | "unsupported"
  /** Refused in the browser; only its own settings can undo that */
  | "blocked"
  | "off"
  | "on";

/** What the server knows: its public key and who is signed in */
export type PushSetup = { key: string; userId: string };

// Whose notifications this browser is meant to show. Stays after signing out, so they come back with the same person.
const WANTED = "logistix:push";

let state: PushState = "unknown";
let checked: string | null = null;
const listeners = new Set<() => void>();
const set = (next: PushState) => {
  state = next;
  listeners.forEach((run) => run());
};
const listen = (run: () => void) => {
  listeners.add(run);
  return () => void listeners.delete(run);
};

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const current = async () => (supported() ? ((await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription()) ?? null) : null);
const bytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function subscribe({ key, userId }: PushSetup) {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;
  const old = await pushManager.getSubscription();
  // Made with another key of ours: the browser would refuse a second one
  const oldKey = old?.options.applicationServerKey;
  if (old && oldKey && btoa(String.fromCharCode(...new Uint8Array(oldKey))) !== btoa(String.fromCharCode(...bytes(key)))) await old.unsubscribe();
  const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  const { p256dh, auth } = subscription.toJSON().keys!;
  if (!(await saveDevice({ endpoint: subscription.endpoint, p256dh, auth }))) throw new Error("not saved");
  localStorage.setItem(WANTED, userId);
}

async function check(setup: PushSetup): Promise<PushState> {
  if (!supported()) return /iPhone|iPad|iPod/.test(navigator.userAgent) ? "install" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted") return "off";
  const subscription = await current();
  if (subscription) {
    const on = await isDeviceOn(subscription.endpoint);
    if (on !== false) return on ? "on" : "unknown";
  }
  if (localStorage.getItem(WANTED) !== setup.userId) return "off";
  // Browsers sometimes drop the address on their own, and signing out gives it up: take a new one quietly
  await subscribe(setup);
  return "on";
}

export function usePush(setup: PushSetup | null) {
  useEffect(() => {
    if (!setup || checked === setup.userId) return;
    checked = setup.userId;
    check(setup).then(set, () => set("off"));
  }, [setup]);
  return useSyncExternalStore(listen, () => state, () => "unknown" as const);
}

/** Asks the browser for permission, so it has to run straight from a click. False: something went wrong. */
export async function turnPushOn(setup: PushSetup, hello: { title: string; body: string }): Promise<boolean> {
  const answer = await Notification.requestPermission();
  if (answer !== "granted") {
    set(answer === "denied" ? "blocked" : "off");
    return true;
  }
  try {
    // The browser waits for its push service without a limit
    await Promise.race([subscribe(setup), new Promise((_, fail) => setTimeout(() => fail(new Error("too slow")), 30_000))]);
    set("on");
  } catch {
    return false;
  }
  // The first one right away, to see how they look
  const registration = await navigator.serviceWorker.ready;
  await registration.showNotification(hello.title, { body: hello.body, icon: "/icons/icon-192.png", badge: "/icons/badge.png", tag: "hello", data: { link: "/dashboard" } }).catch(() => undefined);
  return true;
}

export async function turnPushOff(): Promise<boolean> {
  const subscription = await current();
  if (subscription && !(await removeDevice(subscription.endpoint))) return false;
  await subscription?.unsubscribe();
  localStorage.removeItem(WANTED);
  set("off");
  return true;
}

/** Before signing out: whoever uses this browser next must not see this person's notifications */
export async function releasePush() {
  const subscription = await current().catch(() => null);
  if (!subscription) return;
  await Promise.race([removeDevice(subscription.endpoint), new Promise((done) => setTimeout(done, 3000))]);
  await subscription.unsubscribe().catch(() => undefined);
  checked = null;
  set("unknown");
}
