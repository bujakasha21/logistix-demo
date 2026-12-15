import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { getCarrierPublic } from "@/lib/dashboard";
import { requireRole } from "@/lib/profile";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = { title: "Novi zahtjev" };

export default async function Page({ searchParams }: PageProps<"/dashboard/zahtjevi/novi">) {
  // Prefilled from the home page form (?od=Tuzla&do=Sarajevo)
  const { od, do: to, prevoznik } = await searchParams;
  // After sign-in come back to the same form, private request included
  await requireRole("customer", typeof prevoznik === "string" ? `/dashboard/zahtjevi/novi?prevoznik=${encodeURIComponent(prevoznik)}` : "/dashboard/zahtjevi/novi");
  // From a carrier's profile (?prevoznik=<id>): a private request for them
  const carrier = typeof prevoznik === "string" && prevoznik ? await getCarrierPublic(prevoznik) : null;
  const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 100) : "");
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader
        title={carrier ? `Zahtjev za ${carrier.display_name}` : "Novi zahtjev"}
        text={carrier ? "Opiši prevoz, a prevoznik ti pošalje cijenu." : "Što preciznije opišeš, to tačnije ponude dobiješ."}
      />
      <RequestForm today={today} pickup={text(od)} dropoff={text(to)} target={carrier ? { id: carrier.user_id, name: carrier.display_name } : undefined} />
    </>
  );
}
