import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { ApiError, apiFetch, getSession } from "./session";

export type Role = "customer" | "carrier";

export type Profile = {
  user_id: string;
  role: Role;
  phone: string | null;
  city: string | null;
  created_at: string;
  /** Sees the Administracija page; still a customer or carrier like everyone else */
  is_admin: boolean;
};

/** The signed-in user's profile, or null if they have not picked a role yet. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  try {
    return await apiFetch<Profile>("/me/profile");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    // 423: an admin blocked this account; every page that needs the profile ends up on the notice
    if (error instanceof ApiError && error.status === 423) redirect("/blokiran");
    throw error;
  }
});

/** For pages behind sign-in: session + profile, or a redirect to the right step. */
export async function requireProfile(next = "/dashboard") {
  const session = await getSession();
  if (!session) redirect(`/prijava?next=${encodeURIComponent(next)}`);
  const profile = await getProfile();
  if (!profile) redirect("/izbor-uloge");
  return { user: session.user, profile };
}

/** Pages for one role only: the other role goes back to the overview. */
export async function requireRole(role: Role, next = "/dashboard") {
  const result = await requireProfile(next);
  if (result.profile.role !== role) redirect("/dashboard");
  return result;
}
