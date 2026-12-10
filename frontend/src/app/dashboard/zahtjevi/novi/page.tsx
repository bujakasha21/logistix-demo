import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { requireRole } from "@/lib/profile";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = { title: "Novi zahtjev" };

export default async function Page({ searchParams }: PageProps<"/dashboard/zahtjevi/novi">) {
  await requireRole("customer", "/dashboard/zahtjevi/novi");
  // Prefilled from the home page form (?od=Tuzla&do=Sarajevo)
  const { od, do: to } = await searchParams;
  const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 100) : "");
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title="Novi zahtjev" text="Što preciznije opišeš, to tačnije ponude dobiješ." />
      <RequestForm today={today} pickup={text(od)} dropoff={text(to)} />
    </>
  );
}
