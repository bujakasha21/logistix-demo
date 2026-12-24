"use client";

import { useEffect, useState } from "react";
import { Gavel } from "lucide-react";
import { useT } from "#i18n";
import { auctionLeft } from "@/lib/requests";

/** Time left in an auction, counted down every half minute; null once it is over */
export function useAuctionLeft(endsAt: string | null) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt ? auctionLeft(t, endsAt, now) : null;
}

/** The auction at a glance: time left, the lowest price so far, the starting price */
export function AuctionInfo({ endsAt, lowest, start, mine }: { endsAt: string; lowest: number | null; start: number | null; mine?: number | null }) {
  const t = useT();
  const left = useAuctionLeft(endsAt);
  const leading = mine != null && lowest != null && mine <= lowest;
  return (
    <div className="flex flex-col gap-3 border-b border-navy-100 pb-5">
      <p className="flex items-center justify-between gap-3 text-sm font-semibold text-accent-ink">
        <span className="flex items-center gap-1.5">
          <Gavel className="size-4" aria-hidden />
          {t("Licitacija")}
        </span>
        <span className="font-medium tabular-nums">{left ?? t("završena")}</span>
      </p>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs text-navy-500">{t("Najniža ponuda")}</p>
          <p className="text-2xl font-semibold text-navy-950 tabular-nums">{lowest != null ? t.km(lowest) : t("Još nijedna")}</p>
        </div>
        {start != null && (
          <div className="text-right">
            <p className="text-xs text-navy-500">{t("Početna cijena")}</p>
            <p className="font-semibold text-navy-700 tabular-nums">{t.km(start)}</p>
          </div>
        )}
      </div>
      {mine != null && <p className="text-sm text-navy-600">{t(leading ? "Tvoja ponuda je trenutno najniža." : "Neko je ponudio manje od tebe. Možeš spustiti cijenu.")}</p>}
    </div>
  );
}
