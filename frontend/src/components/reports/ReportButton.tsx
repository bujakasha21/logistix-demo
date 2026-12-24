"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { useT } from "#i18n";
import { sendReport, type ReportTarget } from "@/app/dashboard/report-actions";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { REPORT_REASONS, type ReportReason } from "@/lib/admin";

/** A quiet link that opens the report form in place */
export function ReportButton({ target, id, label }: { target: ReportTarget; id: string | number; label: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (sent !== null)
    return (
      <Alert tone="success">
        {t("Prijava je poslana administratoru. Druga strana neće saznati ko je prijavio.")}{" "}
        <Link href={`/dashboard/prijave/${sent}`} className="font-semibold underline underline-offset-2">
          {t("Dodaj slike kao dokaz")}
        </Link>
      </Alert>
    );
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 self-start px-1 text-sm font-medium text-navy-500 hover:text-hot-ink">
        <Flag className="size-4" aria-hidden />
        {label}
      </button>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) return;
        start(async () => {
          const result = await sendReport(target, String(id), reason, details);
          setError(result.error ?? "");
          if (result.id !== undefined) setSent(result.id);
        });
      }}
      className="card flex flex-col gap-5 p-5 sm:p-6"
    >
      <div>
        <h2 className="text-lg font-semibold text-navy-950">{label}</h2>
        <p className="mt-1 text-sm text-navy-500">
          {t(target === "offer" ? "Prijavu čita samo administrator, a uz nju i ovaj razgovor." : "Prijavu čita samo administrator.")} {t("Slike možeš dodati kad je pošalješ.")}
        </p>
      </div>
      <fieldset className="flex flex-col gap-2.5">
        <legend className={`${labelClass} mb-2`}>{t("Razlog")}</legend>
        {(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => (
          <label key={r} className="flex items-center gap-3 text-navy-800">
            <input type="radio" name="razlog" value={r} checked={reason === r} onChange={() => setReason(r)} required className="size-4 accent-accent-500" />
            {t(REPORT_REASONS[r])}
          </label>
        ))}
      </fieldset>
      <label className={`flex flex-col gap-1 ${labelClass}`}>
        {t("Šta se desilo?")}
        <textarea value={details} onChange={(e) => setDetails(e.target.value)} required minLength={5} maxLength={2000} rows={3} className={`${inputClass} resize-y`} />
      </label>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3">
        <Button type="submit" loading={pending}>
          {t("Pošalji prijavu")}
        </Button>
        <Button type="button" variant="quiet" onClick={() => setOpen(false)}>
          {t("Odustani")}
        </Button>
      </div>
    </form>
  );
}
