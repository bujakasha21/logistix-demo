"use client";

import Link from "next/link";
import { LangToggle } from "@/components/LangToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useEffect, useState } from "react";
import { useT } from "#i18n";
import { ArrowRight } from "lucide-react";
import { ButtonLink, Logo } from "@/components/ui";
import { msg } from "@/lib/i18n/core";
import { GridLines } from "./GridLines";

const LINKS = [
  { href: "#kako-radi", label: msg("Kako radi") },
  { href: "#za-prevoznike", label: msg("Za prevoznike") },
  { href: "#pitanja", label: msg("Pitanja") },
];

/** Desktop link: a line draws in under it from the left, and leaves to the right */
const underline =
  "relative py-1 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-right after:scale-x-0 after:bg-hot after:transition-transform after:duration-300 after:ease-out hover:after:origin-left hover:after:scale-x-100 motion-reduce:after:transition-none";

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const account = signedIn
    ? { href: "/dashboard", label: t("Moj nalog") }
    : { href: "/prijava", label: t("Prijava") };

  // While the menu covers the screen the page behind it stays still; Escape or a wider window closes it
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const wide = window.matchMedia("(min-width: 48rem)");
    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", close);
    return () => {
      document.documentElement.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", close);
    };
  }, [open]);

  return (
    <header className="on-brand absolute inset-x-0 top-0 z-30">
      <div className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo light />

        <nav aria-label={t("Glavni meni")} className="hidden items-center gap-8 md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className={`text-sm font-medium text-navy-200 transition-colors hover:text-white ${underline}`}>
              {t(link.label)}
            </a>
          ))}
          <LangToggle onDark />
          <ThemeToggle onDark />
          <Link href={account.href} className={`text-sm font-semibold text-white ${underline}`}>
            {account.label}
          </Link>
          <ButtonLink href="/dashboard/zahtjevi/novi" className="py-2.5">
            {t("Objavi zahtjev")}
          </ButtonLink>
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobilni-meni"
          aria-label={t(open ? "Zatvori meni" : "Otvori meni")}
          className="relative -mr-2.5 size-11 md:hidden"
        >
          {/* Two lines that turn into an X */}
          {["-translate-y-[4.5px]", "translate-y-[4.5px]"].map((apart, i) => (
            <span
              key={apart}
              aria-hidden
              className={`absolute top-1/2 left-2.5 -mt-px h-[1.5px] w-6 bg-white transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] motion-reduce:transition-none ${open ? (i ? "-rotate-45" : "rotate-45") : apart}`}
            />
          ))}
        </button>
      </div>

      <MobileMenu open={open} close={() => setOpen(false)} account={account} />
    </header>
  );
}

/** Phones: a full-screen graphite sheet unrolls from the top, the hero's grid draws itself, then the links rise one by one */
function MobileMenu({ open, close, account }: { open: boolean; close: () => void; account: { href: string; label: string } }) {
  const t = useT();
  const rise = (i: number) => ({
    className: `transition-[translate,opacity] duration-500 ease-out motion-reduce:transition-none ${open ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`,
    style: { transitionDelay: open ? `${250 + i * 70}ms` : "0ms" },
  });
  const links = [...LINKS.map((link) => ({ ...link, label: t(link.label) })), account];
  return (
    <div
      id="mobilni-meni"
      inert={!open}
      className={`fixed inset-0 isolate flex flex-col overflow-y-auto bg-brand px-5 pt-28 pb-8 text-white transition-[clip-path,visibility] duration-600 ease-[cubic-bezier(0.76,0,0.24,1)] motion-reduce:transition-none sm:px-8 md:hidden ${
        open ? "visible [clip-path:inset(0)]" : "invisible [clip-path:inset(0_0_100%_0)]"
      }`}
    >
      <GridLines row="top-[72%]" drawn={open} />
      <nav aria-label={t("Glavni meni")} className="flex flex-col">
        {links.map((link, i) => (
          <div key={link.href} {...rise(i)}>
            <Link
              href={link.href}
              onClick={close}
              className="group flex items-center justify-between border-b border-white/15 py-5 text-[2rem] leading-tight font-light tracking-[-0.03em] active:text-hot"
            >
              {link.label}
              <ArrowRight className="size-6 text-white/50 transition-transform group-active:translate-x-1" strokeWidth={1.25} aria-hidden />
            </Link>
          </div>
        ))}
      </nav>
      <div {...rise(links.length)} className={`${rise(links.length).className} mt-auto flex items-center gap-4 pt-10`}>
        <ButtonLink href="/dashboard/zahtjevi/novi" className="h-14 flex-1 text-base">
          {t("Objavi zahtjev")}
        </ButtonLink>
        <LangToggle onDark />
        <ThemeToggle onDark />
      </div>
    </div>
  );
}
