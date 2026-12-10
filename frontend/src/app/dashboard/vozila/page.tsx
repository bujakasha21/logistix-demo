import { Truck } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { requireRole } from "@/lib/profile";

export const metadata: Metadata = { title: "Vozila" };

export default async function Page() {
  await requireRole("carrier", "/dashboard/vozila");

  return (
    <>
      <PageHeader title="Vozila" />
      <EmptyState icon={Truck} title="Još nema vozila" text="Dodaj vozila u postavkama profila: tip, nosivost i dimenzije tovarnog prostora." action={{ href: "/dashboard/postavke", label: "Otvori postavke" }} />
    </>
  );
}
