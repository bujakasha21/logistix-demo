"use client";

import { useT } from "#i18n";
import { Button, ButtonLink } from "@/components/ui";

/** A page or its data failed to load (often: the API or the database is not running) */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useT();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-5 py-24">
      <h1 className="text-3xl font-bold text-navy-950">{t("Stranica se nije učitala")}</h1>
      <p className="text-navy-600">{t("Server trenutno ne odgovara. Pokušaj ponovo za par sekundi.")}</p>
      {process.env.NODE_ENV === "development" && (
        <p className="rounded-lg border-l-2 border-signal bg-navy-50 px-4 py-3 text-sm text-navy-700">
          {t("Lokalno: provjeri da rade baza i API. Iz korijena projekta pokreni")} <code className="font-semibold">npm run dev</code>
          {t(", pa pogledaj greške sa oznakom [db] ili [api].")}
          {error.digest && <span className="mt-1 block text-xs text-navy-500">{t("Oznaka greške: {code}", { code: error.digest })}</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => retry()}>{t("Pokušaj ponovo")}</Button>
        <ButtonLink href="/" variant="quiet">
          {t("Na početnu")}
        </ButtonLink>
      </div>
    </main>
  );
}
