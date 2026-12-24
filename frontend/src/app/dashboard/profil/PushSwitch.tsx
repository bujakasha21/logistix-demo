"use client";

import { useState, useTransition } from "react";
import { useT } from "#i18n";
import { Switch } from "@/components/form/controls";
import { Alert } from "@/components/ui";
import { msg } from "@/lib/i18n/core";
import { turnPushOff, turnPushOn, usePush, type PushSetup, type PushState } from "@/lib/push";

const TEXT: Partial<Record<PushState, string>> = {
  install: msg("Na iPhoneu prvo dodaj LogistiX na početni ekran: u Safariju dodirni Podijeli, pa „Dodaj na početni ekran“. Zatim ga otvori odatle i ovdje uključi obavještenja."),
  unsupported: msg("Ovaj preglednik ne podržava obavještenja."),
  blocked: msg("Obavještenja su blokirana u pregledniku. Dozvoli ih za LogistiX u postavkama stranice, pa je osvježi."),
};

/** Notifications of this phone or computer, for each device on its own */
export function PushSwitch({ setup }: { setup: PushSetup }) {
  const t = useT();
  const state = usePush(setup);
  const [failed, setFailed] = useState(false);
  // Shown at once: the first time the browser needs a few seconds
  const [wanted, setWanted] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-4">
      <Switch
        label={t("Obavještenja na ovom uređaju")}
        text={t(TEXT[state] ?? "Nove ture, ponude, poruke i dogovori stižu i kad je LogistiX zatvoren.")}
        checked={pending ? wanted : state === "on"}
        disabled={pending || (state !== "on" && state !== "off")}
        onChange={(e) => {
          const on = e.target.checked;
          setWanted(on);
          start(async () => {
            const ok = on ? await turnPushOn(setup, { title: t("Obavještenja su uključena"), body: t("Ovako će stizati nove ponude, poruke i dogovori.") }) : await turnPushOff();
            setFailed(!ok);
          });
        }}
      />
      {failed && <Alert>{t("Nije sačuvano. Pokušaj ponovo.")}</Alert>}
    </div>
  );
}
