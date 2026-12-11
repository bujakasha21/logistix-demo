"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { ButtonLink, Logo } from "@/components/ui";

const LINKS = [
  { href: "#kako-radi", label: "Kako radi" },
  { href: "#za-prevoznike", label: "Za prevoznike" },
  { href: "#pitanja", label: "Pitanja" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const account = signedIn
    ? { href: "/dashboard", label: "Moj nalog" }
    : { href: "/prijava", label: "Prijava" };

  return (
    <header className="on-brand absolute inset-x-0 top-0 z-30">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo light />

        <nav aria-label="Glavni meni" className="hidden items-center gap-8 md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="text-sm font-medium text-navy-200 transition-colors hover:text-white">
              {link.label}
            </a>
          ))}
          <ThemeToggle onDark />
          <Link href={account.href} className="text-sm font-semibold text-white hover:underline">
            {account.label}
          </Link>
          <ButtonLink href="/dashboard/zahtjevi/novi" className="py-2.5">
            Objavi zahtjev
          </ButtonLink>
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobilni-meni"
          aria-label={open ? "Zatvori meni" : "Otvori meni"}
          className="grid size-11 place-items-center rounded-lg text-white hover:bg-navy-800 md:hidden"
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {open && (
        <nav id="mobilni-meni" aria-label="Glavni meni" className="mx-5 rounded-lg bg-surface p-2 md:hidden">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-md px-4 py-3 font-medium text-navy-900 hover:bg-navy-50"
            >
              {link.label}
            </a>
          ))}
          <Link href={account.href} className="block rounded-md px-4 py-3 font-semibold text-navy-900 hover:bg-navy-50">
            {account.label}
          </Link>
          <ButtonLink href="/dashboard/zahtjevi/novi" className="mt-2 w-full">
            Objavi zahtjev
          </ButtonLink>
        </nav>
      )}
    </header>
  );
}
