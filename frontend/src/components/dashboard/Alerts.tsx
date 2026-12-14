import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BellOff } from "lucide-react";
import type { Tone } from "./Lists";

export type AlertItem = { icon: LucideIcon; tone: Tone; title: string; text: string; href: string };

const TONES: Record<Tone, string> = {
  hot: "bg-hot-50 text-hot-ink",
  blue: "bg-accent-50 text-accent-ink",
  green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  violet: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
};

/** What needs the user's attention now, each kind with its own colored icon */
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
                <span className={`grid size-9 shrink-0 place-items-center ${TONES[a.tone]}`}>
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
