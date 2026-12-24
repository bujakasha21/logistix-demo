"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronRight, PanelLeft } from "lucide-react";
import { useT } from "#i18n";
import { Logo } from "@/components/ui";
import { ProfileMenu } from "./ProfileMenu";
import { UnreadCount } from "./UnreadCount";
import { GROUPS, NAV, isActive, type Area, type NavItem } from "./nav";

const SidebarContext = createContext<{ collapsed: boolean; toggle: () => void }>({ collapsed: false, toggle: () => {} });

/** Holds whether the desktop side menu is folded to icons; the choice is in a cookie, so the server renders it right at once */
export function SidebarProvider({ initial, children }: { initial: boolean; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(initial);
  const toggle = useCallback(() => setCollapsed((c) => !c), []);

  useEffect(() => {
    document.cookie = `sidebar=${collapsed ? "icons" : "full"}; path=/; max-age=31536000; samesite=lax`;
  }, [collapsed]);

  // Ctrl/Cmd + B, as in most editors
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      toggle();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [toggle]);

  return <SidebarContext value={{ collapsed, toggle }}>{children}</SidebarContext>;
}

export function SidebarTrigger() {
  const t = useT();
  const { collapsed, toggle } = use(SidebarContext);
  const label = t(collapsed ? "Proširi meni" : "Skupi meni");
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={!collapsed}
      aria-controls="bocni-meni"
      aria-label={label}
      title={`${label} (Ctrl/⌘ + B)`}
      className="-ml-3 hidden size-10 place-items-center text-navy-500 transition-colors hover:text-icon-hover lg:grid"
    >
      <PanelLeft className="size-[18px]" strokeWidth={1.75} aria-hidden />
    </button>
  );
}

/** Desktop menu. Folding only narrows it: icons keep their place, and everything beside them fades */
export function SideNav({ area, unread, name, image }: { area: Area; unread: number; name: string; image: string | null }) {
  const t = useT();
  const { collapsed } = use(SidebarContext);
  const fade = `transition-opacity duration-200 motion-reduce:transition-none ${collapsed ? "opacity-0" : "opacity-100"}`;
  return (
    <aside
      id="bocni-meni"
      // Maps measure their width only when the window changes
      onTransitionEnd={(e) => e.target === e.currentTarget && window.dispatchEvent(new Event("resize"))}
      className={`sticky top-0 z-40 hidden h-screen shrink-0 flex-col bg-deep px-3 transition-[width] duration-300 ease-out motion-reduce:transition-none lg:flex ${collapsed ? "w-[4.125rem]" : "w-64"}`}
    >
      <div className="-mx-3 flex h-[4.5rem] shrink-0 items-center overflow-hidden border-b border-white/10 px-[1.3125rem]">
        {collapsed ? (
          <Link href="/" aria-label={t("LogistiX, početna")} className="rounded-md grid size-6 shrink-0 place-items-center bg-accent-500 font-extrabold text-white">
            X
          </Link>
        ) : (
          <Logo light />
        )}
      </div>

      <nav aria-label={t("Glavni meni")} className="flex flex-1 flex-col gap-5 py-5">
        {GROUPS[area].map((group) => (
          <div key={group.label} role="group" aria-label={t(group.label)} className="flex flex-col gap-0.5">
            <p aria-hidden className={`mb-1 truncate px-3 text-xs font-medium text-white/50 ${fade}`}>
              {t(group.label)}
            </p>
            {group.hrefs.map((href) => {
              const item = NAV[area].find((i) => i.href === href)!;
              return <SideItem key={href} item={item} unread={item.unread ? unread : 0} collapsed={collapsed} fade={fade} />;
            })}
          </div>
        ))}
      </nav>

      <div className="-mx-3 border-t border-white/10 p-3">
        <ProfileMenu area={area} name={name} image={image} />
      </div>
    </aside>
  );
}

function SideItem({ item, unread, collapsed, fade }: { item: NavItem; unread: number; collapsed: boolean; fade: string }) {
  const t = useT();
  const pathname = usePathname();
  const view = useSearchParams().get("prikaz");
  const [open, setOpen] = useState(true);
  const active = isActive(pathname, item.href);
  const shown = open && !collapsed;

  return (
    <div className="relative">
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className="peer group flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/70 transition-colors hover:bg-white/8 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:font-semibold aria-[current=page]:text-white"
      >
        <span className="relative shrink-0">
          <item.icon className="size-[18px] text-white/60 transition-colors group-hover:text-white group-aria-[current=page]:text-hot" strokeWidth={1.75} aria-hidden />
          {/* Folded: a dot stands in for the number */}
          {unread > 0 && collapsed && <span aria-hidden className="absolute -top-1 -right-1 size-2 rounded-full bg-signal" />}
        </span>
        <span className={`min-w-0 flex-1 truncate ${fade}`}>{t(item.label)}</span>
        <span className={fade}>
          <UnreadCount count={unread} />
        </span>
      </Link>
      {collapsed && (
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-full ml-5 -translate-y-1/2 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium whitespace-nowrap text-white opacity-0 transition-opacity peer-hover:opacity-100 peer-focus-visible:opacity-100">
          {t(item.label)}
        </span>
      )}

      {item.sub && (
        <>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-label={t(open ? "Sakrij podmeni: {name}" : "Prikaži podmeni: {name}", { name: t(item.label) })}
              className="absolute top-0 right-0 grid size-10 place-items-center text-white/50 hover:text-white"
            >
              <ChevronRight className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-90" : ""}`} strokeWidth={1.75} aria-hidden />
            </button>
          )}
          <div inert={!shown} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${shown ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <ul className="ml-[1.3rem] flex min-h-0 flex-col overflow-hidden border-l border-white/15">
              {item.sub.map((sub) => (
                <li key={sub.href} className="pl-3">
                  <Link
                    href={sub.href}
                    aria-current={pathname === item.href && view === sub.view ? "page" : undefined}
                    className="flex h-9 items-center truncate px-3 text-sm whitespace-nowrap text-white/60 transition-colors hover:bg-white/8 hover:text-white aria-[current=page]:font-semibold aria-[current=page]:text-white"
                  >
                    {t(sub.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
