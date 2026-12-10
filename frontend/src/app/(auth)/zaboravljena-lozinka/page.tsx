import type { Metadata } from "next";
import { RequestResetForm } from "@/components/auth/PasswordResetForms";

export const metadata: Metadata = { title: "Zaboravljena lozinka" };

export default function Page() {
  return <RequestResetForm />;
}
