"use client";

import { useState } from "react";
import { useT } from "#i18n";
import { Button } from "./ui";

/** For actions that cannot be taken back: the first click asks, the second one does it */
export function ConfirmButton({ label, question, confirm, busy, onConfirm }: { label: string; question: string; confirm: string; busy: boolean; onConfirm: () => void }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <Button type="button" variant="quiet" onClick={() => setAsking(true)} disabled={busy} className="self-start">
        {label}
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-sm text-navy-700">{question}</p>
      <Button type="button" onClick={onConfirm} loading={busy}>
        {confirm}
      </Button>
      <button type="button" onClick={() => setAsking(false)} disabled={busy} className="text-sm font-medium text-navy-500 hover:text-navy-950">
        {t("Odustani")}
      </button>
    </div>
  );
}
