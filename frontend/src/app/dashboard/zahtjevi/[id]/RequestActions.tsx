"use client";

import { useState, useTransition } from "react";
import { useT } from "#i18n";
import { cancelRequest } from "@/app/dashboard/offer-actions";
import { Alert, Button, ButtonLink } from "@/components/ui";
import type { RequestStatus } from "@/lib/requests";

/** Customer's own request: change it while no offers came, cancel it until a carrier is chosen */
export function RequestActions({ id, status, pendingOffers }: { id: number; status: RequestStatus; pendingOffers: number }) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (status !== "open" && status !== "has_offers") return null;

  const cancel = () =>
    start(async () => {
      const result = await cancelRequest(id);
      setError(result.error ?? "");
      setConfirming(false);
    });

  return (
    <div className="flex flex-col gap-3 border-t border-navy-100 pt-5">
      {error && <Alert>{error}</Alert>}
      {confirming ? (
        <>
          <p className="text-sm text-navy-700">
            {pendingOffers > 1
              ? t("Otkazati zahtjev? Prevoznici ga više neće vidjeti, a {n} ponude koje čekaju se odbijaju.", { n: pendingOffers })
              : t(pendingOffers === 1 ? "Otkazati zahtjev? Prevoznici ga više neće vidjeti, a ponuda koja čeka se odbija." : "Otkazati zahtjev? Prevoznici ga više neće vidjeti.")}
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Button type="button" onClick={cancel} loading={pending} className="bg-hot! text-on-hot! hover:bg-hot/85!">
              {t("Da, otkaži")}
            </Button>
            <button type="button" onClick={() => setConfirming(false)} className="text-sm font-medium text-navy-500 hover:text-navy-950">
              {t("Odustani##zahtjev")}
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-5">
          {status === "open" && (
            <ButtonLink href={`/dashboard/zahtjevi/${id}/izmjena`} variant="quiet">
              {t("Izmijeni")}
            </ButtonLink>
          )}
          <button type="button" onClick={() => setConfirming(true)} className="text-sm font-medium text-navy-500 hover:text-hot-ink">
            {t("Otkaži zahtjev")}
          </button>
        </div>
      )}
    </div>
  );
}
