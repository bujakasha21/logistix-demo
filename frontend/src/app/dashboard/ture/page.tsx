import { Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { requireRole } from "@/lib/profile";

export const metadata: Metadata = { title: "Ture u mom području" };

export default async function Page() {
  await requireRole("carrier", "/dashboard/ture");

  return (
    <>
      <PageHeader title="Ture u mom području" />
      <EmptyState icon={MapIcon} title="Još nema tura" text="Ovdje će se pojaviti zahtjevi korisnika iz tvog područja, koji odgovaraju tvojim vozilima." />
    </>
  );
}
