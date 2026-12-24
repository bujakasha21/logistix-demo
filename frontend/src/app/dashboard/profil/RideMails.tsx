"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useT } from "#i18n";
import { Switch } from "@/components/form/controls";
import { Alert } from "@/components/ui";
import { setRideMails } from "./actions";

export function RideMails({ on }: { on: boolean }) {
  const t = useT();
  const [shown, show] = useOptimistic(on);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-4">
      <Switch
        label={t("Nove ture i na mail")}
        text={t("Kad neko objavi turu u tvom krugu, za vrste tereta koje voziš. U zvonce stiže uvijek.")}
        checked={shown}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          start(async () => {
            show(next);
            setError((await setRideMails(next)).error ?? "");
          });
        }}
      />
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
