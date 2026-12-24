import type { LucideIcon } from "lucide-react";
import { Briefcase, FileText, Flag, LayoutGrid, LifeBuoy, Map as MapIcon, MessageSquare, MessagesSquare, Navigation, Plus, Star, Truck, UserRound, Users } from "lucide-react";
import type { Profile, Role } from "@/lib/profile";

/** Which menu and top bar someone gets: an admin has their own, whatever role is on the profile */
export type Area = Role | "admin";
export const areaOf = (profile: Pick<Profile, "role" | "is_admin">): Area => (profile.is_admin ? "admin" : profile.role);

/** `unread`: shows the number of what is waiting next to it (messages; for the admin open reports) */
export type NavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean; unread?: boolean; center?: boolean; short?: string; sub?: { href: string; label: string; view: string | null }[] };

// Every page in the menus; `mobile`: in the bottom bar (max 5; `center`: the raised one in the middle, `short`: its label there), the rest is reachable from Profil. The side menu picks from here through GROUPS
export const NAV: Record<Area, NavItem[]> = {
  customer: [
    { href: "/dashboard", label: "Pregled", icon: LayoutGrid, mobile: true },
    { href: "/dashboard/zahtjevi", label: "Moji zahtjevi", short: "Zahtjevi", icon: FileText, mobile: true, center: true },
    // On phones "Novi zahtjev" stays reachable from the top bar and the request list
    { href: "/dashboard/zahtjevi/novi", label: "Novi zahtjev", icon: Plus },
    { href: "/dashboard/ponude", label: "Ponude", icon: MessageSquare, mobile: true },
    // Agreed jobs on the road; on phones reachable from Profil
    { href: "/dashboard/pracenje", label: "Praćenje", icon: Navigation },
    { href: "/dashboard/poruke", label: "Poruke", icon: MessagesSquare, mobile: true, unread: true },
    { href: "/dashboard/ocjene", label: "Ocjene", icon: Star },
    // Not in the side menu: in the account menu, and on phones below Profil
    { href: "/dashboard/prijave", label: "Moje prijave", icon: Flag },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true },
  ],
  carrier: [
    { href: "/dashboard", label: "Pregled", icon: LayoutGrid, mobile: true },
    // Tours in the area, sent offers and agreed jobs, all in one place
    {
      href: "/dashboard/ture",
      label: "Ture",
      icon: MapIcon,
      mobile: true,
      center: true,
      // `view`: the page's ?prikaz= value
      sub: [
        { href: "/dashboard/ture", label: "Nove ture", view: null },
        { href: "/dashboard/ture?prikaz=povratak", label: "Prazne vožnje", view: "povratak" },
        { href: "/dashboard/ture?prikaz=ponude", label: "Moje ponude", view: "ponude" },
        { href: "/dashboard/ture?prikaz=dogovoreno", label: "Dogovoreno", view: "dogovoreno" },
        { href: "/dashboard/ture?prikaz=pracenje", label: "Praćenje", view: "pracenje" },
      ],
    },
    { href: "/dashboard/poruke", label: "Poruke", icon: MessagesSquare, mobile: true, unread: true },
    { href: "/dashboard/vozila", label: "Vozila", icon: Truck, mobile: true },
    // On phones from the job in Praćenje, and below Profil
    { href: "/dashboard/pomoc", label: "Pomoć na putu", icon: LifeBuoy },
    { href: "/dashboard/ocjene", label: "Ocjene", icon: Star },
    // Not in the side menu: in the account menu, and on phones below Profil
    { href: "/dashboard/prijave", label: "Moje prijave", icon: Flag },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true },
  ],
  admin: [
    { href: "/dashboard/admin", label: "Pregled", icon: LayoutGrid, mobile: true },
    { href: "/dashboard/admin/korisnici", label: "Korisnici", icon: Users, mobile: true },
    { href: "/dashboard/admin/poslovi", label: "Poslovi", icon: Briefcase, mobile: true, center: true },
    { href: "/dashboard/admin/prijave", label: "Prijave", icon: Flag, mobile: true, unread: true },
    { href: "/dashboard/profil", label: "Profil", icon: UserRound, mobile: true },
  ],
};

/** The desktop side menu, in named groups; the profile is in the menu at its foot */
export const GROUPS: Record<Area, { label: string; hrefs: string[] }[]> = {
  customer: [
    { label: "Prevoz", hrefs: ["/dashboard", "/dashboard/zahtjevi", "/dashboard/zahtjevi/novi", "/dashboard/ponude", "/dashboard/pracenje"] },
    { label: "Razgovori i ocjene", hrefs: ["/dashboard/poruke", "/dashboard/ocjene"] },
  ],
  carrier: [
    { label: "Posao", hrefs: ["/dashboard", "/dashboard/ture", "/dashboard/vozila", "/dashboard/pomoc"] },
    { label: "Razgovori i ocjene", hrefs: ["/dashboard/poruke", "/dashboard/ocjene"] },
  ],
  admin: [{ label: "Administracija", hrefs: ["/dashboard/admin", "/dashboard/admin/korisnici", "/dashboard/admin/poslovi", "/dashboard/admin/prijave"] }],
};

const NAV_HREFS = new Set(Object.values(NAV).flat().map((item) => item.href));

/** A page below an item counts as that item, unless it has an item of its own */
export function isActive(pathname: string, href: string) {
  if (href === "/dashboard" || href === "/dashboard/admin") return pathname === href;
  return pathname === href || (pathname.startsWith(`${href}/`) && !NAV_HREFS.has(pathname));
}

export const ROLE_LABEL: Record<Area, string> = { customer: "Korisnik", carrier: "Prevoznik", admin: "Administrator" };
