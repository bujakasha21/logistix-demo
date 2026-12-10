import { BottomNav, Sidebar } from "@/components/dashboard/DashboardNav";
import { Logo } from "@/components/ui";
import { requireProfile } from "@/lib/profile";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { user, profile } = await requireProfile();

  return (
    <div className="flex min-h-screen bg-navy-50">
      <Sidebar role={profile.role} name={user.name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-navy-900 px-5 py-4 lg:hidden">
          <Logo light />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-8 pb-28 sm:px-8 lg:pb-12">{children}</main>
      </div>
      <BottomNav role={profile.role} />
    </div>
  );
}
