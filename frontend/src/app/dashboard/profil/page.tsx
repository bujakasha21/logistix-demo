import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { NAV, ROLE_LABEL } from "@/components/dashboard/nav";
import { requireProfile } from "@/lib/profile";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Profil" };

export default async function Page() {
  const { user, profile } = await requireProfile("/dashboard/profil");
  // On mobile these pages are not in the bottom bar, so they are linked here
  const more = NAV[profile.role].filter((item) => !item.mobile);

  return (
    <>
      <PageHeader title="Profil" />
      <div className="grid gap-6">
        <section className="rounded-lg bg-white p-5 sm:p-8">
          <div className="mb-6 flex items-center gap-4">
            <div className="grid size-14 place-items-center rounded-full bg-navy-900 text-xl font-bold text-white" aria-hidden>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-lg font-semibold text-navy-950">{user.name}</p>
              <p className="text-sm text-navy-500">
                {user.email} · {ROLE_LABEL[profile.role]}
              </p>
            </div>
          </div>
          <ProfileForm phone={profile.phone} city={profile.city} />
        </section>

        <section className="rounded-lg bg-white p-2 lg:hidden">
          {more.map((item) => (
            <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-md px-4 py-3 text-navy-800 hover:bg-navy-50">
              <item.icon className="size-[18px] text-navy-500" strokeWidth={1.75} aria-hidden />
              {item.label}
            </Link>
          ))}
        </section>

        <SignOutButton className="self-start rounded-lg px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50" />
      </div>
    </>
  );
}
