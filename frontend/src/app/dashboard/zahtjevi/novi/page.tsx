import { PageHeader } from "@/components/dashboard/PageHeader";
import { getCarrierPublic } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { requireRole } from "@/lib/profile";
import { RequestForm } from "./RequestForm";

export const generateMetadata = pageTitle("Novi zahtjev");

export default async function Page({ searchParams }: PageProps<"/dashboard/zahtjevi/novi">) {
  // Prefilled from the home page form (?od=Tuzla&do=Sarajevo)
  const { od, do: to, prevoznik } = await searchParams;
  // After sign-in come back to the same form, private request included
  await requireRole("customer", typeof prevoznik === "string" ? `/dashboard/zahtjevi/novi?prevoznik=${encodeURIComponent(prevoznik)}` : "/dashboard/zahtjevi/novi");
  const t = await getT();
  // From a carrier's profile (?prevoznik=<id>): a private request for them
  const carrier = typeof prevoznik === "string" && prevoznik ? await getCarrierPublic(prevoznik) : null;
  const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 100) : "");
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader
        title={carrier ? t("Zahtjev za {name}", { name: carrier.display_name }) : t("Novi zahtjev")}
        text={t(carrier ? "Opiši prevoz, a prevoznik ti pošalje cijenu." : "Što preciznije opišeš, to tačnije ponude dobiješ.")}
      />
      <RequestForm today={today} pickup={text(od)} dropoff={text(to)} target={carrier ? { id: carrier.user_id, name: carrier.display_name } : undefined} />
    </>
  );
}
