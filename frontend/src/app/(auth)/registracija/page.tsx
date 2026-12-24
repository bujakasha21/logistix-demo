import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { enabledProviders } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { safeNext } from "@/lib/redirect";
import { getSession } from "@/lib/session";

export const generateMetadata = pageTitle("Registracija");

export default async function Page({ searchParams }: PageProps<"/registracija">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getSession()) redirect(next);

  return (
    <AuthForm
      mode="registracija"
      next={next}
      oauthError={typeof params.error === "string" ? params.error : undefined}
      providers={enabledProviders}
    />
  );
}
