import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/auth/PasswordResetForms";

export const metadata: Metadata = { title: "Nova lozinka" };

export default async function Page({ searchParams }: PageProps<"/nova-lozinka">) {
  const { token, error } = await searchParams;
  return (
    <NewPasswordForm
      token={typeof token === "string" ? token : undefined}
      linkError={typeof error === "string" ? error : undefined}
    />
  );
}
