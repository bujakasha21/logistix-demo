"use server";

import { revalidatePath } from "next/cache";
import { apiFetch } from "@/lib/session";

/** Opening the bell marks everything read; a failure only means the count comes back later */
export async function readAllNotifications() {
  await apiFetch("/me/notifications/read", { method: "POST" }).catch(() => undefined);
  revalidatePath("/dashboard", "layout");
}
