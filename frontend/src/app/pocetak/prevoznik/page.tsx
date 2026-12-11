import type { Metadata } from "next";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { getCarrierProfile, getVehicles } from "@/lib/carrier";
import { requireRole } from "@/lib/profile";
import { CarrierOnboarding } from "./CarrierOnboarding";

export const metadata: Metadata = { title: "Profil prevoznika" };

export default async function Page() {
  const { user, profile } = await requireRole("carrier", "/pocetak/prevoznik");
  const [carrier, vehicles] = await Promise.all([getCarrierProfile(), getVehicles()]);

  return (
    <OnboardingShell>
      <CarrierOnboarding
        initial={{
          type: carrier?.type ?? null,
          displayName: carrier?.display_name ?? user.name,
          companyId: carrier?.company_id_number ?? "",
          phone: profile.phone ?? "",
          vehicleType: vehicles[0]?.type ?? null,
          payloadKg: vehicles[0] ? String(vehicles[0].payload_kg) : "",
          hasLift: vehicles[0]?.has_lift ?? false,
          city: carrier?.base_city ?? "",
          radiusKm: carrier?.radius_km ?? 50,
          services: carrier?.services ?? [],
        }}
        hasVehicle={vehicles.length > 0}
      />
    </OnboardingShell>
  );
}
