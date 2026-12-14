"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, MapPin, Plus, Search, Truck, UserRound } from "lucide-react";
import type { Role } from "@/lib/profile";
import { ButtonLink, Logo } from "@/components/ui";
import { Avatar } from "./Avatar";
import { SignOutButton } from "./SignOutButton";
import { NAV, ROLE_LABEL, type NavItem } from "./nav";

const NAV_HREFS = new Set(Object.values(NAV).flat().map((item) => item.href));

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  return pathname === href || (pathname.startsWith(`${href}/`) && !NAV_HREFS.has(pathname));
}

/** What the top bar shows besides the logo: the carrier's area and what is waiting */
export type NavSummary = {
  /** Carrier: "Istočno Sarajevo, 50 km" */
  area: string | null;
  /** Carrier: new tours in the area; customer: offers waiting for an answer */
  waiting: number;
  /** Messages the user has not read yet */
  unread: number;
  /** Finished jobs waiting for the user's rating */
  reviews?: number;
};

function UnreadCount({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-signal px-1 text-[11px] font-bold text-white tabular-nums">
      {count > 9 ? "9+" : count}
      <span className="sr-only"> nepročitanih</span>
    </span>
  );
}

function ProfileMenu({ role, name, image }: { role: Role; name: string; image: string | null }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Close on a click outside or on Escape
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menu.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const item = "flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-navy-700 hover:bg-navy-50 hover:text-navy-950";
  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-3 rounded-full py-1 pr-1 pl-1 text-left hover:bg-navy-50 sm:pr-3"
      >
        <span className={`rounded-full p-0.5 ring-1 ${pathname === "/dashboard/profil" ? "ring-accent-500" : "ring-transparent"}`}>
          <Avatar name={name} image={image} size={44} />
        </span>
        <span className="hidden flex-col leading-tight sm:flex">
          <span className="max-w-40 truncate text-sm font-semibold text-navy-950">{name}</span>
          <span className="text-xs text-navy-500">{ROLE_LABEL[role]}</span>
        </span>
        <ChevronDown className={`hidden size-4 text-navy-400 transition-transform sm:block ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-40 mt-2 w-56 border border-navy-100 bg-surface py-2" onClick={() => setOpen(false)}>
          <Link role="menuitem" href="/dashboard/profil" className={item}>
            <UserRound className="size-4 text-navy-400" aria-hidden />
            Profil
          </Link>
          {role === "carrier" && (
            <>
              <Link role="menuitem" href="/pocetak/prevoznik?korak=3" className={item}>
                <MapPin className="size-4 text-navy-400" aria-hidden />
                Područje i vrste tura
              </Link>
              <Link role="menuitem" href="/dashboard/vozila" className={item}>
                <Truck className="size-4 text-navy-400" aria-hidden />
                Vozila
              </Link>
            </>
          )}
          <div className="my-2 h-px bg-navy-100" />
          <SignOutButton className="w-full px-4 py-2.5 text-left text-sm font-medium text-navy-500 hover:bg-navy-50 hover:text-red-600" />
        </div>
      )}
    </div>
  );
}

export function TopNav({ role, name, image, summary }: { role: Role; name: string; image: string | null; summary: NavSummary }) {
  const carrier = role === "carrier";
  // A finished job waiting for a rating comes first; otherwise new tours or waiting offers
  const reviews = summary.reviews ?? 0;
  const alerts = reviews
    ? { href: "/dashboard/ocjene", label: `${reviews} ${reviews === 1 ? "posao čeka" : "posla čekaju"} tvoju ocjenu`, count: reviews }
    : carrier
      ? { href: "/dashboard/ture", label: `${summary.waiting} novih tura u tvom krugu`, count: summary.waiting }
      : { href: "/dashboard/ponude", label: `${summary.waiting} ponuda čeka tvoj odgovor`, count: summary.waiting };

  return (
    <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur">
      <div className="flex h-[4.5rem] items-center gap-6 px-5 sm:px-8 lg:px-7">
        <Logo />
        {carrier && summary.area && (
          <Link
            href="/pocetak/prevoznik?korak=3"
            title="Promijeni područje"
            className="hidden items-center gap-2 border-l border-navy-100 pl-6 text-sm text-navy-600 hover:text-navy-950 md:flex"
          >
            <MapPin className="size-4 text-accent-ink" aria-hidden />
            <span>
              Voziš iz <span className="font-semibold text-navy-950">{summary.area}</span>
            </span>
          </Link>
        )}
        <div className="ml-auto flex items-center gap-3 sm:gap-5">
          {carrier ? (
            // The button's own inline-flex would beat "hidden", so a wrapper hides it on small screens
            <span className="hidden md:block">
              <ButtonLink href="/dashboard/ture" variant="quiet" className="h-10 px-4">
                <Search className="size-4" aria-hidden />
                Pronađi ture
              </ButtonLink>
            </span>
          ) : (
            <span className="hidden sm:block">
              <ButtonLink href="/dashboard/zahtjevi/novi" className="h-10 px-4">
                <Plus className="size-4" aria-hidden />
                Novi zahtjev
              </ButtonLink>
            </span>
          )}
          <ThemeToggle />
          <Link href={alerts.href} aria-label={alerts.label} title={alerts.label} className="relative grid size-10 place-items-center text-navy-500 hover:text-navy-950">
            <Bell className="size-5" strokeWidth={1.75} aria-hidden />
            {alerts.count > 0 && (
              <span className="absolute top-1 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-signal px-1 text-[11px] font-bold text-white tabular-nums">
                {alerts.count > 9 ? "9+" : alerts.count}
              </span>
            )}
          </Link>
          <ProfileMenu role={role} name={name} image={image} />
        </div>
      </div>
      <div className="h-px bg-navy-100" />
    </header>
  );
}

export function SideNav({ role, unread }: { role: Role; unread: number }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-[4.5rem] hidden h-[calc(100vh-4.5rem)] w-64 shrink-0 flex-col border-r border-navy-100 bg-white px-4 py-8 lg:flex dark:bg-surface">
      <p className="px-3 text-xs font-medium text-navy-400">{ROLE_LABEL[role]}</p>
      <nav aria-label="Glavni meni" className="mt-3 flex flex-1 flex-col gap-1">
        {NAV[role].filter((item) => !item.bottom).map((item) => (
          <SideLink key={item.href} item={item} active={isActive(pathname, item.href)} unread={item.unread ? unread : 0} />
        ))}
        <div className="mt-auto flex flex-col gap-1 border-t border-navy-100 pt-4">
          {NAV[role].filter((item) => item.bottom).map((item) => (
            <SideLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
        </div>
      </nav>
      <SignOutButton className="mt-3 self-start px-3 text-sm font-medium text-navy-400 hover:text-red-600" />
    </aside>
  );
}

/** Active: white with a red outline and a light red wash from the left; in dark mode a blue fill with a white outline */
function SideLink({ item, active, unread = 0 }: { item: NavItem; active: boolean; unread?: number }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className="group flex items-center gap-3 border border-transparent px-3 py-2.5 text-sm font-medium text-navy-500 transition-colors hover:bg-navy-50 hover:text-navy-950 aria-[current=page]:border-active aria-[current=page]:bg-linear-to-r aria-[current=page]:from-active/12 aria-[current=page]:to-transparent aria-[current=page]:font-semibold aria-[current=page]:text-active-ink dark:aria-[current=page]:bg-none dark:aria-[current=page]:bg-active-bg"
    >
      <item.icon
        className="size-[18px] text-navy-300 transition-colors group-hover:text-navy-500 group-aria-[current=page]:text-active-ink"
        strokeWidth={1.75}
        aria-hidden
      />
      {item.label}
      <span className="ml-auto">
        <UnreadCount count={unread} />
      </span>
    </Link>
  );
}

export function BottomNav({ role, unread }: { role: Role; unread: number }) {
  const pathname = usePathname();
  const items = NAV[role].filter((item) => item.mobile);
  return (
    <nav
      aria-label="Glavni meni"
      className="fixed inset-x-0 bottom-0 z-20 grid bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      <span className="absolute inset-x-0 top-0 h-px bg-navy-100" aria-hidden />
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href) ? "page" : undefined}
          className="flex flex-col items-center gap-0.5 border-t-2 border-transparent pt-2 pb-2 text-[11px] font-medium text-navy-400 aria-[current=page]:border-active aria-[current=page]:bg-active-bg aria-[current=page]:text-active-ink"
        >
          <span className="relative">
            <item.icon className="size-5" strokeWidth={1.75} aria-hidden />
            {item.unread && (
              <span className="absolute -top-1.5 -right-3">
                <UnreadCount count={unread} />
              </span>
            )}
          </span>
          <span className="max-w-full truncate px-1">{item.label.split(" ")[0]}</span>
        </Link>
      ))}
    </nav>
  );
}
