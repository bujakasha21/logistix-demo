import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BellOff } from "lucide-react";

export type AlertItem = { icon: LucideIcon; title: string; text: string; href: string };

/** What needs the user's attention now */
export function Alerts({ items }: { items: AlertItem[] }) {
  return (
    <section className="card flex flex-col" aria-labelledby="obavjestenja">
      <h2 id="obavjestenja" className="border-b border-navy-100 px-5 py-4 text-lg font-semibold text-navy-950">
        Obavještenja
      </h2>
      {items.length ? (
        <ul className="flex flex-col divide-y divide-navy-100">
          {items.map((a) => (
            <li key={a.title}>
              <Link href={a.href} className="flex items-start gap-3 px-5 py-3.5 hover:bg-navy-50">
                <span className={`grid size-9 shrink-0 place-items-center bg-hot-50 text-hot-ink`}>
                  <a.icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                </span>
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
          Sve je riješeno. Novo se pojavi ovdje.
        </p>
      )}
    </section>
  );
}
