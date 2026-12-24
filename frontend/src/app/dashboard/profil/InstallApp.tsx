"use client";

import { useT } from "#i18n";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui";
import { install, useInstallState } from "@/lib/install";

/** Phones and tablets: put LogistiX on the home screen; gone once it runs as an app */
export function InstallApp() {
  const t = useT();
  const state = useInstallState();
  if (state === "unknown" || state === "installed") return null;
  return (
    <section className="card flex flex-col items-start gap-3 p-6 lg:hidden">
      <h2 className="flex items-center gap-2.5 font-semibold text-navy-950">
        <Smartphone className="size-5 text-hot-ink" strokeWidth={1.75} aria-hidden />
        {t("LogistiX na telefonu")}
      </h2>
      <p className="text-sm text-navy-600">
        {state === "prompt" && t("Dodaj LogistiX na početni ekran i otvaraj ga kao aplikaciju, bez pretraživača.")}
        {state === "ios" && t("U Safariju dodirni Podijeli, pa „Dodaj na početni ekran“. LogistiX se onda otvara kao aplikacija.")}
        {state === "manual" && t("U meniju pretraživača izaberi „Dodaj na početni ekran“ ili „Instaliraj aplikaciju“. LogistiX se onda otvara kao aplikacija.")}
      </p>
      {state === "prompt" && (
        <Button type="button" onClick={install} className="mt-1">
          {t("Instaliraj")}
        </Button>
      )}
    </section>
  );
}
