import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { AdminOverview } from "./admin";
import { requireProfile } from "./profile";
import { apiFetch } from "./session";

/** Every admin page starts with this: for everyone else the page does not exist */
export async function requireAdmin(next = "/dashboard/admin") {
  const result = await requireProfile(next);
  if (!result.profile.is_admin) notFound();
  return result;
}

/** Cached per request: the menu and the overview page both need it */
export const getAdminOverview = cache(() => apiFetch<AdminOverview>("/admin/overview"));
