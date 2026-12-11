import type { LucideIcon } from "lucide-react";
import { CircleCheck, FileText, Gauge, LayoutGrid, Map as MapIcon, MessageSquare, Plus, Star, Truck, UserRound } from "lucide-react";
import type { Role } from "@/lib/profile";

export type NavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean };

// `mobile: true` items go to the bottom bar (max 5); the rest are reachable from Profil
export const NAV: Record<Role, NavItem[]> = {
  customer: [
    { href: "/dashboard", label: "Pregled", icon: LayoutGrid, mobile: true },
    { href: "/dashboard/zahtjevi", label: "Moji zahtjevi", icon: FileText, mobile: true },
    { href: "/dashboard/zahtjevi/novi", label: "Novi zahtjev", icon: Plus, mobile: true },
    { href: "/dashboard/ponude", label: "Ponude", icon: MessageSquare, mobile: true },
    { href: "/dashboard/ocjene", label: "Ocjene", icon: Star },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true },
  ],
  carrier: [
    { href: "/dashboard", label: "Pregled", icon: LayoutGrid, mobile: true },
    { href: "/dashboard/ture", label: "Ture u mom području", icon: MapIcon, mobile: true },
    { href: "/dashboard/ponude", label: "Moje ponude", icon: MessageSquare, mobile: true },
    { href: "/dashboard/poslovi", label: "Dogovoreni poslovi", icon: CircleCheck, mobile: true },
    { href: "/dashboard/vozila", label: "Vozila", icon: Truck },
    { href: "/pocetak/prevoznik", label: "Profil prevoznika", icon: Gauge },
    { href: "/dashboard/ocjene", label: "Ocjene", icon: Star },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true },
  ],
};

export const ROLE_LABEL: Record<Role, string> = { customer: "Korisnik", carrier: "Prevoznik" };
