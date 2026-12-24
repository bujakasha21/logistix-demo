import Link from "next/link";
import { useT } from "#i18n";
import { Logo } from "@/components/ui";
import { msg } from "@/lib/i18n/core";

const GROUPS = [
  {
    title: "LogistiX",
    links: [
      { href: "/#kako-radi", label: msg("Kako radi") },
      { href: "/#za-prevoznike", label: msg("Za prevoznike") },
      { href: "/#pitanja", label: msg("Česta pitanja") },
    ],
  },
  {
    title: msg("Pravno"),
    links: [
      { href: "/privatnost", label: msg("Politika privatnosti") },
      { href: "/uslovi", label: msg("Uslovi korištenja") },
      { href: "/brisanje-podataka", label: msg("Brisanje podataka") },
    ],
  },
];

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="on-brand bg-brand text-navy-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 pt-14 pb-8 sm:grid-cols-[1.5fr_1fr_1fr] sm:px-8">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">{t("Prevoz i selidbe širom Bosne i Hercegovine.")}</p>
        </div>
        {GROUPS.map((group) => (
          <nav key={group.title} aria-label={t(group.title)}>
            <p className="text-sm font-semibold text-white">{t(group.title)}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-white">
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="mx-auto max-w-7xl px-5 pb-8 text-xs text-navy-400 sm:px-8">© 2026 LogistiX</p>
    </footer>
  );
}
