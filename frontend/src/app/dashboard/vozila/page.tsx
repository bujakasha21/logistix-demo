import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { VehicleManager } from "@/components/vehicles/VehicleManager";
import { getVehicles } from "@/lib/carrier";
import { formatNumber } from "@/lib/format";
import { requireRole } from "@/lib/profile";

export const metadata: Metadata = { title: "Vozila" };

export default async function Page() {
  await requireRole("carrier", "/dashboard/vozila");
  const vehicles = await getVehicles();
  const total = vehicles.reduce((sum, v) => sum + v.payload_kg, 0);

  return (
    <>
      <PageHeader
        title="Vozila"
        text={
          vehicles.length
            ? `${vehicles.length} ${vehicles.length === 1 ? "vozilo" : "vozila"}, ukupno ${formatNumber(total)} kg nosivosti.`
            : "Dodaj vozilo da bi vidio ture koje mu odgovaraju."
        }
      />
      <div className="mt-8 max-w-3xl">
        <VehicleManager initial={vehicles} keepOne />
      </div>
    </>
  );
}
