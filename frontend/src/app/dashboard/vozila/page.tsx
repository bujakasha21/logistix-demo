import { PageHeader } from "@/components/dashboard/PageHeader";
import { VehicleManager } from "@/components/vehicles/VehicleManager";
import { getVehicles } from "@/lib/carrier";
import { getT, pageTitle } from "@/lib/i18n/server";
import { requireRole } from "@/lib/profile";
import { payloadClass } from "@/lib/vehicles";

export const generateMetadata = pageTitle("Vozila");

export default async function Page() {
  await requireRole("carrier", "/dashboard/vozila");
  const t = await getT();
  const vehicles = await getVehicles();
  const biggest = Math.max(0, ...vehicles.map((v) => v.payload_kg));

  return (
    <>
      <PageHeader
        title={t("Vozila")}
        text={
          vehicles.length
            ? t(vehicles.length === 1 ? "{n} vozilo, najveća nosivost {payload}." : "{n} vozila, najveća nosivost {payload}.", {
                n: vehicles.length,
                payload: t(payloadClass(biggest)).toLowerCase(),
              })
            : t("Dodaj vozilo da bi vidio ture koje mu odgovaraju.")
        }
      />
      <div className="mt-8 max-w-3xl">
        <VehicleManager initial={vehicles} keepOne />
      </div>
    </>
  );
}
