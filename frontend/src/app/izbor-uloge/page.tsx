import { redirect } from "next/navigation";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { pageTitle } from "@/lib/i18n/server";
import { getProfile } from "@/lib/profile";
import { getSession } from "@/lib/session";
import { RoleChoice } from "./RoleChoice";

export const generateMetadata = pageTitle("Izaberi ulogu");

export default async function Page() {
  const session = await getSession();
  if (!session) redirect("/prijava?next=/izbor-uloge");
  if (await getProfile()) redirect("/dashboard");

  return (
    <OnboardingShell>
      <RoleChoice name={session.user.name.split(" ")[0]} />
    </OnboardingShell>
  );
}
