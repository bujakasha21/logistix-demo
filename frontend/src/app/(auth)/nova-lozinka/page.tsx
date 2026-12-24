import { NewPasswordForm } from "@/components/auth/PasswordResetForms";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Nova lozinka");

export default async function Page({ searchParams }: PageProps<"/nova-lozinka">) {
  const { token, error } = await searchParams;
  return (
    <NewPasswordForm
      token={typeof token === "string" ? token : undefined}
      linkError={typeof error === "string" ? error : undefined}
    />
  );
}
