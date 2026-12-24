import { useT } from "#i18n";
import { ButtonLink } from "@/components/ui";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Stranica ne postoji");

export default function NotFound() {
  const t = useT();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-5 py-24">
      <p className="text-sm font-semibold text-navy-500">404</p>
      <h1 className="text-3xl font-bold text-navy-950">{t("Ova stranica ne postoji")}</h1>
      <p className="text-navy-600">{t("Možda je oglas obrisan ili je link pogrešan.")}</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/dashboard">{t("Na pregled")}</ButtonLink>
        <ButtonLink href="/" variant="quiet">
          {t("Na početnu")}
        </ButtonLink>
      </div>
    </main>
  );
}
