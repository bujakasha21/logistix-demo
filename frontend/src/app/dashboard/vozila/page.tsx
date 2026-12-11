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
      <EmptyState icon={Truck} title="Još nema vozila" text="Dodaj vozilo da bi vidio ture koje mu odgovaraju." action={{ href: "/pocetak/prevoznik", label: "Dodaj vozilo" }} />
    </>
  );
}
