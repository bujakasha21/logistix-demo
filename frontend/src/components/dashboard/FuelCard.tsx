import { ArrowDown, ArrowUp, Fuel } from "lucide-react";
import { useT } from "#i18n";
import { FUEL_LABEL, type FuelKind, type FuelPrices } from "@/lib/analytics";
import type { T } from "@/lib/i18n/core";
import { DieselChart } from "./DieselChart";

// Always two decimals, like at the pump
const price = (t: T, value: string) => (t.lang === "en" ? Number(value).toFixed(2) : Number(value).toFixed(2).replace(".", ","));

function Change({ now, before }: { now: string; before?: string }) {
  const t = useT();
  if (!before) return null;
  const diff = Number(now) - Number(before);
  if (Math.abs(diff) < 0.005) return <span className="text-xs text-navy-400">{t("bez promjene")}</span>;
  const Icon = diff > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={`flex items-center gap-0.5 text-xs font-medium tabular-nums ${diff > 0 ? "text-hot-ink" : "text-accent-ink"}`}>
      <Icon className="size-3" aria-hidden />
      {price(t, String(Math.abs(diff)))}
      <span className="sr-only"> {t(diff > 0 ? "skuplje nego prije" : "jeftinije nego prije")}</span>
    </span>
  );
}

/** Average fuel prices in BiH from the latest daily reading, with the source and its date */
export function FuelCard({ fuel }: { fuel: FuelPrices | null }) {
  const t = useT();
  if (!fuel) {
    return (
      <section className="card flex flex-col gap-2 p-6">
        <h2 className="flex items-center gap-2 font-semibold text-navy-950">
          <Fuel className="size-4 text-accent-ink" aria-hidden />
          {t("Cijene goriva")}
        </h2>
        <p className="text-sm text-navy-500">{t("Trenutno nema podataka o cijenama goriva.")}</p>
      </section>
    );
  }
  const others = (["petrol95", "petrol98", "lpg"] as FuelKind[]).filter((k) => fuel.prices[k]);
  const host = new URL(fuel.source_url).hostname.replace(/^www\./, "");

  return (
    <section className="card flex flex-col gap-5 p-6">
      <h2 className="flex items-center gap-2 font-semibold text-navy-950">
        <Fuel className="size-4 text-accent-ink" aria-hidden />
        {t("Gorivo u BiH danas")}
      </h2>
      {fuel.prices.diesel && (
        <div>
          <p className="text-sm text-navy-500">{t("Dizel, prosjek")}</p>
          <p className="flex items-baseline gap-3">
            <span className="text-4xl font-semibold text-navy-950 tabular-nums">{price(t, fuel.prices.diesel)}</span>
            <span className="text-sm text-navy-500">{t("KM/l")}</span>
            <Change now={fuel.prices.diesel} before={fuel.previous.diesel} />
          </p>
        </div>
      )}
      <DieselChart history={fuel.diesel_history} />
      <dl className="grid grid-cols-3 gap-3 border-t border-navy-100 pt-4">
        {others.map((k) => (
          <div key={k}>
            <dt className="text-xs text-navy-500">{t(FUEL_LABEL[k])}</dt>
            <dd className="font-semibold text-navy-950 tabular-nums">{price(t, fuel.prices[k]!)}</dd>
            <Change now={fuel.prices[k]!} before={fuel.previous[k]} />
          </div>
        ))}
      </dl>
      <p className="text-xs text-navy-500">
        {t("Prosjek za cijelu BiH na dan {date} Izvor:", { date: t.date(fuel.day) })}{" "}
        <a href={fuel.source_url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-navy-950">
          {host}
        </a>
        . {t("Cijene na pumpama se razlikuju.")}
      </p>
    </section>
  );
}
