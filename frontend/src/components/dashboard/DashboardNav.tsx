"use client";

import Link from "next/link";
import { LangToggle } from "@/components/LangToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { usePathname } from "next/navigation";
import { MapPin, Search } from "lucide-react";
import { useT } from "#i18n";
import { ButtonLink, Logo } from "@/components/ui";
import type { NotificationList } from "@/lib/notifications";
import type { PushSetup } from "@/lib/push";
import { NewRequestButton } from "./NewRequestButton";
import { NotificationBell } from "./NotificationBell";
import { ProfileMenu } from "./ProfileMenu";
import { SidebarTrigger } from "./Sidebar";
import { UnreadCount } from "./UnreadCount";
import { NAV, isActive, type Area } from "./nav";

/** What the top bar shows besides the logo: the carrier's area and what is waiting */
export type NavSummary = {
  /** Carrier: "Istočno Sarajevo, 50 km" */
  area: string | null;
  /** Messages the user has not read yet; for the admin, open reports */
  unread: number;
};

export function TopNav({
  area,
  name,
  image,
  summary,
  notifications,
  push,
}: {
  area: Area;
  name: string;
  image: string | null;
  summary: NavSummary;
  notifications: NotificationList;
  push: PushSetup | null;
}) {
  const t = useT();
  const carrier = area === "carrier";

  return (
    <header className="sticky top-0 z-30 bg-card/95 backdrop-blur">
      <div className="flex h-[4.5rem] items-center gap-6 px-5 sm:px-8">
        {/* On desktop the logo is at the top of the side menu */}
        <span className="lg:hidden">
          <Logo />
        </span>
        <SidebarTrigger />
        {carrier && summary.area && (
          <Link
            href="/pocetak/prevoznik?korak=3"
            title={t("Promijeni područje")}
            className="hidden items-center gap-2 border-l border-navy-100 pl-6 text-sm text-navy-600 hover:text-navy-950 md:flex lg:border-l-0 lg:pl-0"
          >
            <MapPin className="size-4 text-accent-ink" aria-hidden />
            <span>
              {t("Voziš iz")} <span className="font-semibold text-navy-950">{summary.area}</span>
            </span>
          </Link>
        )}
        <div className="ml-auto flex items-center gap-1 sm:gap-5">
          {carrier ? (
            // The button's own inline-flex would beat "hidden", so a wrapper hides it on small screens
            <span className="hidden md:block">
              <ButtonLink href="/dashboard/ture" variant="quiet" className="h-10 px-4">
                <Search className="size-4" aria-hidden />
                {t("Pronađi ture")}
              </ButtonLink>
            </span>
          ) : (
            area === "customer" && (
              <span className="hidden sm:block">
                <NewRequestButton />
              </span>
            )
          )}
          <LangToggle />
          <ThemeToggle />
          <NotificationBell list={notifications} push={push} />
          {/* On desktop the person is at the foot of the side menu */}
          <span className="lg:hidden">
            <ProfileMenu area={area} name={name} image={image} compact />
          </span>
        </div>
      </div>
      <div className="h-px bg-navy-100" />
    </header>
  );
}

/** Phones: the main page of each role is a blue circle in the middle; the others are icons that fill in when active */
export function BottomNav({ area, unread }: { area: Area; unread: number }) {
  const t = useT();
  const pathname = usePathname();
  const center = NAV[area].find((item) => item.center)!;
  const items = NAV[area].filter((item) => item.mobile && !item.center);
  items.splice(Math.floor(items.length / 2), 0, center);
  return (
    <nav
      aria-label={t("Glavni meni")}
      className="fixed inset-x-0 bottom-0 z-20 grid border-t border-navy-100 bg-card px-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href) ? "page" : undefined}
          className="group flex flex-col items-center justify-end gap-1 pt-2.5 text-[11px] font-medium text-navy-500 aria-[current=page]:font-semibold aria-[current=page]:text-accent-ink"
        >
          {item.center ? (
            <span className="-mt-8 grid size-14 place-items-center rounded-full bg-accent-500 text-white ring-4 ring-card transition-transform group-active:scale-95">
              <item.icon className="size-6" strokeWidth={1.75} aria-hidden />
            </span>
          ) : (
            <span className="relative">
              <item.icon className="size-[22px] group-aria-[current=page]:fill-current" strokeWidth={1.75} aria-hidden />
              {item.unread && (
                <span className="absolute -top-1.5 -right-3">
                  <UnreadCount count={unread} />
                </span>
              )}
            </span>
          )}
          <span className="max-w-full truncate px-1">{t(item.short ?? item.label)}</span>
        </Link>
      ))}
    </nav>
  );
}
