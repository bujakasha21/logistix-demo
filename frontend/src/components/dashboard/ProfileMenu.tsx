"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown, Flag, MapPin, Truck, UserRound } from "lucide-react";
import { useT } from "#i18n";
import { Avatar } from "./Avatar";
import { SignOutButton } from "./SignOutButton";
import { ROLE_LABEL, type Area } from "./nav";

/** The signed-in person with their menu: at the foot of the side menu, or (`compact`) only the photo in the top bar of small screens */
export function ProfileMenu({ area, name, image, compact = false }: { area: Area; name: string; image: string | null; compact?: boolean }) {
  const t = useT();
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
        aria-label={t("Nalog: {name}", { name })}
        className={compact ? "block rounded-full" : `flex w-full items-center gap-3 p-[3px] text-left transition-colors hover:bg-white/8 ${open ? "bg-white/8" : ""}`}
      >
        <span className={`block shrink-0 rounded-full ${compact ? `p-0.5 ring-1 ${pathname === "/dashboard/profil" ? "ring-accent-500" : "ring-transparent"}` : ""}`}>
          <Avatar name={name} image={image} size={compact ? 44 : 36} />
        </span>
        {!compact && (
          <>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-sm font-semibold text-white">{name}</span>
              <span className="truncate text-xs text-white/60">{t(ROLE_LABEL[area])}</span>
            </span>
            <ChevronsUpDown className="mr-2 size-4 shrink-0 text-white/50" strokeWidth={1.75} aria-hidden />
          </>
        )}
      </button>
      {open && (
        <div role="menu" className={`card absolute z-40 w-56 overflow-hidden py-2 ${compact ? "top-full right-0 mt-2" : "bottom-full left-0 mb-2"}`} onClick={() => setOpen(false)}>
          <Link role="menuitem" href="/dashboard/profil" className={item}>
            <UserRound className="size-4 text-navy-400" aria-hidden />
            {t("Profil")}
          </Link>
          {area === "carrier" && (
            <>
              <Link role="menuitem" href="/pocetak/prevoznik?korak=3" className={item}>
                <MapPin className="size-4 text-navy-400" aria-hidden />
                {t("Područje i vrste tura")}
              </Link>
              <Link role="menuitem" href="/dashboard/vozila" className={item}>
                <Truck className="size-4 text-navy-400" aria-hidden />
                {t("Vozila")}
              </Link>
            </>
          )}
          {area !== "admin" && (
            <Link role="menuitem" href="/dashboard/prijave" className={item}>
              <Flag className="size-4 text-navy-400" aria-hidden />
              {t("Moje prijave")}
            </Link>
          )}
          <div className="my-2 h-px bg-navy-100" />
          <SignOutButton className="w-full px-4 py-2.5 text-left text-sm font-medium text-navy-500 hover:bg-navy-50 hover:text-hot-ink" />
          {/* The app has no footer, so the legal pages are here */}
          <div className="mt-2 flex gap-4 border-t border-navy-100 px-4 pt-3 pb-1 text-xs text-navy-500">
            <Link role="menuitem" href="/privatnost" className="hover:text-navy-950">
              {t("Privatnost")}
            </Link>
            <Link role="menuitem" href="/uslovi" className="hover:text-navy-950">
              {t("Uslovi")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
