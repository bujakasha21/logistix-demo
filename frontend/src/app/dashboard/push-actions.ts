"use server";

import { apiFetch } from "@/lib/session";

export type Device = { endpoint: string; p256dh: string; auth: string };

const post = (path: string, body: object) => apiFetch(`/me/push${path}`, { method: "POST", body: JSON.stringify(body) });

/** False when the server did not take it */
export const saveDevice = async (device: Device) => post("", device).then(() => true, () => false);

export const removeDevice = async (endpoint: string) => post("/off", { endpoint }).then(() => true, () => false);

/** Does this browser get the signed-in user's notifications? Null: could not ask. */
export const isDeviceOn = async (endpoint: string) =>
  apiFetch<{ on: boolean }>("/me/push/check", { method: "POST", body: JSON.stringify({ endpoint }) }).then((r) => r.on, () => null);
