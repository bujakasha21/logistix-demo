import type { LucideIcon } from "lucide-react";
import { FileText, LayoutGrid, Map as MapIcon, MessageSquare, MessagesSquare, Plus, Star, Truck, UserRound } from "lucide-react";
import type { Role } from "@/lib/profile";

/** `unread`: shows the number of unread messages next to it */
export type NavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean; bottom?: boolean; unread?: boolean };

// Desktop side menu shows everything (`bottom`: at its foot, above sign-out); `mobile`: bottom bar (max 5), the rest is reachable from Profil
export const NAV: Record<Role, NavItem[]> = {
  customer: [
    { href: "/dashboard", label: "Pregled", icon: LayoutGrid, mobile: true },
    { href: "/dashboard/zahtjevi", label: "Moji zahtjevi", icon: FileText, mobile: true },
    // On phones "Novi zahtjev" stays reachable from the top bar and the request list
    { href: "/dashboard/zahtjevi/novi", label: "Novi zahtjev", icon: Plus },
    { href: "/dashboard/ponude", label: "Ponude", icon: MessageSquare, mobile: true },
    { href: "/dashboard/poruke", label: "Poruke", icon: MessagesSquare, mobile: true, unread: true },
    { href: "/dashboard/ocjene", label: "Ocjene", icon: Star },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true, bottom: true },
  ],
  carrier: [
    { href: "/dashboard", label: "Pregled", icon: LayoutGrid, mobile: true },
    // Tours in the area, sent offers and agreed jobs, all in one place
    { href: "/dashboard/ture", label: "Ture", icon: MapIcon, mobile: true },
    { href: "/dashboard/poruke", label: "Poruke", icon: MessagesSquare, mobile: true, unread: true },
    { href: "/dashboard/vozila", label: "Vozila", icon: Truck, mobile: true },
    { href: "/dashboard/ocjene", label: "Ocjene", icon: Star },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true, bottom: true },
  ],
};

export const ROLE_LABEL: Record<Role, string> = { customer: "Korisnik", carrier: "Prevoznik" };
