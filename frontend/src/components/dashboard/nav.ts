import type { LucideIcon } from "lucide-react";
import { Briefcase, FileText, Flag, LayoutGrid, Map as MapIcon, MessageSquare, MessagesSquare, Plus, Star, Truck, UserRound, Users } from "lucide-react";
import type { Profile, Role } from "@/lib/profile";

/** Which menu and top bar someone gets: an admin has their own, whatever role is on the profile */
export type Area = Role | "admin";
export const areaOf = (profile: Pick<Profile, "role" | "is_admin">): Area => (profile.is_admin ? "admin" : profile.role);

/** `unread`: shows the number of what is waiting next to it (messages; for the admin open reports) */
export type NavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean; bottom?: boolean; unread?: boolean };

// Desktop side menu shows everything (`bottom`: at its foot, above sign-out); `mobile`: bottom bar (max 5), the rest is reachable from Profil
export const NAV: Record<Area, NavItem[]> = {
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
  admin: [
    { href: "/dashboard/admin", label: "Pregled", icon: LayoutGrid, mobile: true },
    { href: "/dashboard/admin/korisnici", label: "Korisnici", icon: Users, mobile: true },
    { href: "/dashboard/admin/poslovi", label: "Poslovi", icon: Briefcase, mobile: true },
    { href: "/dashboard/admin/prijave", label: "Prijave", icon: Flag, mobile: true, unread: true },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true, bottom: true },
  ],
};

export const ROLE_LABEL: Record<Area, string> = { customer: "Korisnik", carrier: "Prevoznik", admin: "Administrator" };
