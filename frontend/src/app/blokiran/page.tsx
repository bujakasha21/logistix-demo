import { redirect } from "next/navigation";
import { Ban } from "lucide-react";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { getT, pageTitle } from "@/lib/i18n/server";
import { ApiError, apiFetch, getSession } from "@/lib/session";

export const generateMetadata = pageTitle("Nalog je blokiran");

/** Where a blocked account lands instead of the dashboard */
export default async function Page() {
  const session = await getSession();
  if (!session) redirect("/prijava");
  const blocked = await apiFetch("/me/profile").then(
    () => false,
    (error) => error instanceof ApiError && error.status === 423,
  );
  if (!blocked) redirect("/dashboard");

  const t = await getT();
  return (
    <OnboardingShell>
      <div className="flex max-w-md flex-col gap-5">
        <Ban className="size-8 text-hot-ink" aria-hidden />
        <h1 className="text-3xl font-bold text-navy-950">{t("Nalog je blokiran")}</h1>
        <p className="text-lg text-navy-600">
          {t("Administracija LogistiX-a je blokirala nalog {email}. Tvoji otvoreni zahtjevi i ponude su zatvoreni, a nove ne možeš objavljivati.", { email: session.user.email })}
        </p>
        <SignOutButton className="self-start font-semibold text-navy-950 underline decoration-accent-500 decoration-2 underline-offset-4" />
      </div>
    </OnboardingShell>
  );
}
