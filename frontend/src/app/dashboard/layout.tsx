import { BottomNav, SideNav, TopNav, type NavSummary } from "@/components/dashboard/DashboardNav";
import { getCarrierProfile } from "@/lib/carrier";
import { DueReviewsBanner } from "@/components/reviews/DueReviewsBanner";
import { getDueReviews, getMyOffers, getNearbyRequests, getUnread, type DueReview } from "@/lib/dashboard";
import { SiteFooter } from "@/components/SiteFooter";
import { requireProfile } from "@/lib/profile";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { user, profile } = await requireProfile();
  const [summary, due] = await Promise.all([navSummary(profile.role), getDueReviews().catch(() => [] as DueReview[])]);

  return (
    <div className="app flex min-h-screen flex-col bg-app">
      {/* Desktop: the menu runs the full height with the logo on top; the top bar sits to its right */}
      <div className="flex flex-1">
        <SideNav role={profile.role} unread={summary.unread} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopNav role={profile.role} name={user.name} image={user.image ?? null} summary={{ ...summary, reviews: due.length }} />
          <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-16">
          <DueReviewsBanner due={due} />
          {children}
          </main>
        </div>
      </div>
      <div className="on-brand bg-brand pb-16 lg:pb-0">
        <SiteFooter />
      </div>
      <BottomNav role={profile.role} unread={summary.unread} />
    </div>
  );
}

/** The top bar's extras; if the API is down the bar still renders without them */
async function navSummary(role: "customer" | "carrier"): Promise<NavSummary> {
  try {
    const unread = (await getUnread()).count;
    if (role === "carrier") {
      const [carrier, nearby] = await Promise.all([getCarrierProfile(), getNearbyRequests()]);
      return {
        area: carrier?.base_city && carrier.radius_km ? `${carrier.base_city}, ${carrier.radius_km} km` : null,
        waiting: nearby.filter((r) => !r.my_offer_status || r.my_offer_status === "withdrawn").length,
        unread,
      };
    }
    const offers = await getMyOffers();
    return { area: null, waiting: offers.filter((o) => o.status === "pending").length, unread };
  } catch {
    return { area: null, waiting: 0, unread: 0 };
  }
}
