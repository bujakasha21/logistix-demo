import Link from "next/link";
import { Logo } from "@/components/ui";

const GROUPS = [
  {
    title: "LogistiX",
    links: [
      { href: "/#kako-radi", label: "Kako radi" },
      { href: "/#za-prevoznike", label: "Za prevoznike" },
      { href: "/#pitanja", label: "Česta pitanja" },
    ],
  },
  {
    title: "Pravno",
    links: [
      { href: "/privatnost", label: "Politika privatnosti" },
      { href: "/uslovi", label: "Uslovi korištenja" },
      { href: "/brisanje-podataka", label: "Brisanje podataka" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="on-brand bg-brand text-navy-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 pt-14 pb-8 sm:grid-cols-[1.5fr_1fr_1fr] sm:px-8">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">Prevoz i selidbe širom Bosne i Hercegovine.</p>
        </div>
        {GROUPS.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <p className="text-sm font-semibold text-white">{group.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-white">
                    {link.label}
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
