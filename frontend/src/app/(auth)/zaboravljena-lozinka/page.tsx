import { RequestResetForm } from "@/components/auth/PasswordResetForms";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Zaboravljena lozinka");

export default function Page() {
  return <RequestResetForm />;
}
