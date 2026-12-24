"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n/server";
import type { Message, Thread } from "@/lib/messages";
import { ApiError, apiFetch } from "@/lib/session";

type Result = { error?: string };

async function run(path: string, body?: unknown): Promise<Result> {
  const t = await getT();
  try {
    await apiFetch(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: t("Nije uspjelo. Pokušaj ponovo.") };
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

/** Returns the saved message. No revalidation: the conversation adds it itself, and nothing else on the page changes */
export async function sendMessage(offerId: number, body: string): Promise<{ message?: Message; error?: string }> {
  const t = await getT();
  try {
    return { message: await apiFetch<Message>(`/offers/${offerId}/messages`, { method: "POST", body: JSON.stringify({ body }) }) };
  } catch (error) {
    if (error instanceof ApiError && error.status !== 500) return { error: error.message };
    return { error: t("Poruka nije poslana. Pokušaj ponovo.") };
  }
}

/** Price and day; the other side confirms or declines */
export async function proposeAgreement(offerId: number, priceKm: number, day: string) {
  return run(`/offers/${offerId}/proposals`, { price_km: priceKm, transport_date: day });
}

export async function answerProposal(messageId: number, answer: "accept" | "decline") {
  return run(`/messages/${messageId}/${answer}`);
}
