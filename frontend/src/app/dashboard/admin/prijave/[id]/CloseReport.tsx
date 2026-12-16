"use client";

import { useState, useTransition } from "react";
import { Alert, Button } from "@/components/ui";
import { closeReport } from "../../actions";

/** The admin's decision; whoever sent the report is told which one */
export function CloseReport({ id }: { id: number }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const close = (status: "resolved" | "dismissed") => start(async () => setError((await closeReport(id, status)).error ?? ""));
  return (
    <div className="flex flex-col gap-3 border-t border-navy-100 pt-5">
      <div className="flex flex-wrap gap-3">
        <Button type="button" loading={pending} onClick={() => close("resolved")}>
          Označi kao riješeno
        </Button>
        <Button type="button" variant="quiet" disabled={pending} onClick={() => close("dismissed")}>
          Odbaci prijavu
        </Button>
      </div>
      <p className="text-sm text-navy-500">Oboje zatvara razgovore. Ko je prijavio dobija obavještenje o ishodu, prijavljena osoba ne.</p>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
