"use server";

import { revalidatePath } from "next/cache";
import type { Thread } from "@/lib/messages";
import { ApiError, apiFetch } from "@/lib/session";

type Result = { error?: string };

async function run(path: string, body?: unknown): Promise<Result> {
  try {
    await apiFetch(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: "Nije uspjelo. Pokušaj ponovo." };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}

/** The conversation as it is now; null if it cannot be loaded (the page keeps what it shows) */
export async function loadThread(offerId: number): Promise<Thread | null> {
  try {
    return await apiFetch<Thread>(`/offers/${offerId}/messages`);
  } catch {
    return null;
  }
}

export async function sendMessage(offerId: number, body: string) {
  return run(`/offers/${offerId}/messages`, { body });
}

/** Price and day; the other side confirms or declines */
export async function proposeAgreement(offerId: number, priceKm: number, day: string) {
  return run(`/offers/${offerId}/proposals`, { price_km: priceKm, transport_date: day });
}

export async function answerProposal(messageId: number, answer: "accept" | "decline") {
  return run(`/messages/${messageId}/${answer}`);
}
