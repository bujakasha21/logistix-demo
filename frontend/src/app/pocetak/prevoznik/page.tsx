import { initialArea, requestPoints } from "@/lib/area";
import { getCarrierProfile, getVehicles } from "@/lib/carrier";
import { getOpenRequests } from "@/lib/dashboard";
import { pageTitle } from "@/lib/i18n/server";
import { requireRole } from "@/lib/profile";
import { CarrierOnboarding } from "./CarrierOnboarding";

export const generateMetadata = pageTitle("Profil prevoznika");

// ?korak=: which step to open when changing a finished profile (0 Ko si … 5 Pregled)
const LAST_STEP = 5;

export default async function Page({ searchParams }: PageProps<"/pocetak/prevoznik">) {
  const { user, profile } = await requireRole("carrier", "/pocetak/prevoznik");
  const [carrier, vehicles, requests, query] = await Promise.all([getCarrierProfile(), getVehicles(), getOpenRequests(), searchParams]);
  const finished = (carrier?.setup_step ?? 0) >= 4;
  const asked = Number(typeof query.korak === "string" ? query.korak : NaN);
  // A finished profile opens a step for changes, the review by default
  const editStep = finished ? (Number.isInteger(asked) && asked >= 0 && asked <= LAST_STEP ? asked : LAST_STEP) : null;

  return (
    <CarrierOnboarding
      initial={{
        type: carrier?.type ?? null,
        displayName: carrier?.display_name ?? user.name,
        companyId: carrier?.company_id_number ?? "",
        phone: profile.phone ?? "",
        image: user.image ?? null,
        area: initialArea(
          carrier?.base_city ?? null,
          carrier?.base_lat != null ? Number(carrier.base_lat) : null,
          carrier?.base_lng != null ? Number(carrier.base_lng) : null,
          carrier?.radius_km ?? null,
        ),
        services: carrier?.services ?? [],
      }}
      vehicles={vehicles}
      points={requestPoints(requests)}
      userName={user.name}
      editStep={editStep}
    />
  );
}
