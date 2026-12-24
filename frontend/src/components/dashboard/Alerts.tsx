import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BellOff } from "lucide-react";
import { useT } from "#i18n";

export type AlertItem = { icon: LucideIcon; title: string; text: string; href: string };

/** What needs the user's attention now */
export function Alerts({ items }: { items: AlertItem[] }) {
  const t = useT();
  return (
    <section className="card flex flex-col" aria-labelledby="obavjestenja">
      <h2 id="obavjestenja" className="border-b border-navy-100 px-5 py-4 text-lg font-semibold text-navy-950">
        {t("Obavještenja")}
      </h2>
      {items.length ? (
        <ul className="grid gap-x-6 p-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((a) => (
            <li key={a.title}>
              <Link href={a.href} className="flex items-start gap-3 rounded-xl px-3 py-3 hover:bg-navy-50">
                <a.icon className="mt-0.5 size-5 shrink-0 text-hot-ink" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0">
                  <span className="block font-semibold text-navy-950">{a.title}</span>
                  <span className="block text-sm text-navy-500">{a.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-3 px-5 py-6 text-sm text-navy-500">
          <BellOff className="size-5 text-navy-300" aria-hidden />
          {t("Sve je riješeno. Novo se pojavi ovdje.")}
        </p>
      )}
    </section>
  );
}
