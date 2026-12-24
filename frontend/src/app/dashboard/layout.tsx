import { cookies } from "next/headers";
import { Suspense } from "react";
import { LoadingScreen } from "@/components/loading/LoadingScreen";
import { BottomNav, TopNav, type NavSummary } from "@/components/dashboard/DashboardNav";
import { SidebarProvider, SideNav } from "@/components/dashboard/Sidebar";
import { areaOf, type Area } from "@/components/dashboard/nav";
import { getAdminOverview } from "@/lib/admin-data";
import { getCarrierProfile } from "@/lib/carrier";
import { DueReviewsBanner } from "@/components/reviews/DueReviewsBanner";
import { getDueReviews, getNotifications, getPushKey, getUnread, type DueReview } from "@/lib/dashboard";
import { requireProfile } from "@/lib/profile";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // The first visit shows the loading screen at once; later page changes keep the old page under the progress line
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireProfile();
  const area = areaOf(profile);
  const folded = (await cookies()).get("sidebar")?.value === "icons";
  const [summary, due, notifications, pushKey] = await Promise.all([
    navSummary(area),
    area === "admin" ? [] : getDueReviews().catch(() => [] as DueReview[]),
    getNotifications().catch(() => ({ items: [], unread: 0 })),
    getPushKey(),
  ]);

  return (
    <div className="app flex min-h-screen flex-col bg-app">
      {/* Desktop: the menu runs the full height with the logo on top; the top bar sits to its right */}
      <SidebarProvider initial={folded}>
        <div className="flex flex-1">
          <SideNav area={area} unread={summary.unread} name={user.name} image={user.image ?? null} />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopNav area={area} name={user.name} image={user.image ?? null} summary={summary} notifications={notifications} push={pushKey ? { key: pushKey, userId: user.id } : null} />
            <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-16">
            <DueReviewsBanner due={due} />
            {children}
            </main>
          </div>
        </div>
      </SidebarProvider>
      <BottomNav area={area} unread={summary.unread} />
    </div>
  );
}

/** The top bar's extras; if the API is down the bar still renders without them */
async function navSummary(area: Area): Promise<NavSummary> {
  try {
    if (area === "admin") return { area: null, unread: (await getAdminOverview()).reports_open };
    const [unread, carrier] = await Promise.all([getUnread(), area === "carrier" ? getCarrierProfile() : null]);
    return { area: carrier?.base_city && carrier.radius_km ? `${carrier.base_city}, ${carrier.radius_km} km` : null, unread: unread.count };
  } catch {
    return { area: null, unread: 0 };
  }
}
