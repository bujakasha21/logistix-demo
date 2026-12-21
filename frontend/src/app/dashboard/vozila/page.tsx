import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { VehicleManager } from "@/components/vehicles/VehicleManager";
import { getVehicles } from "@/lib/carrier";
import { requireRole } from "@/lib/profile";
import { payloadClass } from "@/lib/vehicles";

export const metadata: Metadata = { title: "Vozila" };

export default async function Page() {
  await requireRole("carrier", "/dashboard/vozila");
  const vehicles = await getVehicles();
  const biggest = Math.max(0, ...vehicles.map((v) => v.payload_kg));

  return (
    <>
      <PageHeader
        title="Vozila"
        text={
          vehicles.length
            ? `${vehicles.length} ${vehicles.length === 1 ? "vozilo" : "vozila"}, najveća nosivost ${payloadClass(biggest).toLowerCase()}.`
            : "Dodaj vozilo da bi vidio ture koje mu odgovaraju."
        }
      />
      <div className="mt-8 max-w-3xl">
        <VehicleManager initial={vehicles} keepOne />
      </div>
    </>
  );
}
