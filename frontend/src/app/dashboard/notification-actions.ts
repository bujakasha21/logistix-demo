"use server";

import { revalidatePath } from "next/cache";
import { apiFetch } from "@/lib/session";

/** Opening a notification marks it read; a failure here must not stop the user from going there */
export async function readNotification(id: number) {
  await apiFetch(`/me/notifications/${id}/read`, { method: "POST" }).catch(() => undefined);
  revalidatePath("/dashboard", "layout");
}

export async function readAllNotifications() {
  await apiFetch("/me/notifications/read", { method: "POST" }).catch(() => undefined);
  revalidatePath("/dashboard", "layout");
}
