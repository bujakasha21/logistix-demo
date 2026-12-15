import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Ban } from "lucide-react";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { ApiError, apiFetch, getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Nalog je blokiran" };

/** Where a blocked account lands instead of the dashboard */
export default async function Page() {
  const session = await getSession();
  if (!session) redirect("/prijava");
  const blocked = await apiFetch("/me/profile").then(
    () => false,
    (error) => error instanceof ApiError && error.status === 423,
  );
  if (!blocked) redirect("/dashboard");

  return (
    <OnboardingShell>
      <div className="flex max-w-md flex-col gap-5">
        <span className="grid size-12 place-items-center bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-300">
          <Ban className="size-6" aria-hidden />
        </span>
        <h1 className="text-3xl font-bold text-navy-950">Nalog je blokiran</h1>
        <p className="text-lg text-navy-600">
          Administracija LogistiX-a je blokirala nalog {session.user.email}. Tvoji otvoreni zahtjevi i ponude su zatvoreni, a nove ne možeš objavljivati.
        </p>
        <SignOutButton className="self-start font-semibold text-navy-950 underline decoration-accent-500 decoration-2 underline-offset-4" />
      </div>
    </OnboardingShell>
  );
}
