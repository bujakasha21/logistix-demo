"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/profile";
import { Logo } from "@/components/ui";
import { NAV, ROLE_LABEL } from "./nav";
import { SignOutButton } from "./SignOutButton";

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  // "/dashboard/zahtjevi" must not light up on "/dashboard/zahtjevi/novi"
  return pathname === href || (pathname.startsWith(`${href}/`) && !NAV_HREFS.has(pathname));
}

const NAV_HREFS = new Set(Object.values(NAV).flat().map((item) => item.href));

export function Sidebar({ role, name }: { role: Role; name: string }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-navy-900 px-4 py-6 lg:flex">
      <div className="px-3">
        <Logo light />
      </div>
      <nav aria-label="Glavni meni" className="mt-8 flex flex-1 flex-col gap-1">
        {NAV[role].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(pathname, item.href) ? "page" : undefined}
            className="flex items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm font-medium text-navy-300 transition-colors hover:text-white aria-[current=page]:border-accent-500 aria-[current=page]:text-white"
          >
            <item.icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="px-3 pt-4">
        <p className="truncate text-sm font-semibold text-white">{name}</p>
        <p className="text-xs text-navy-300">{ROLE_LABEL[role]}</p>
        <SignOutButton className="mt-3 text-sm font-medium text-navy-300 hover:text-white" />
      </div>
    </aside>
  );
}

export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const items = NAV[role].filter((item) => item.mobile);
  return (
    <nav
      aria-label="Glavni meni"
      className="fixed inset-x-0 bottom-0 z-20 grid gap-1 bg-navy-900 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href) ? "page" : undefined}
          className="flex flex-col items-center gap-0.5 rounded-lg border border-transparent py-1.5 text-[11px] font-medium text-navy-300 aria-[current=page]:border-accent-500 aria-[current=page]:text-white"
        >
          <item.icon className="size-5" strokeWidth={1.75} aria-hidden />
          <span className="max-w-full truncate px-1">{item.label.split(" ")[0]}</span>
        </Link>
      ))}
    </nav>
  );
}
