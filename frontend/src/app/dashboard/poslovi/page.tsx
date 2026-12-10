import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { requireRole } from "@/lib/profile";

export const metadata: Metadata = { title: "Dogovoreni poslovi" };

export default async function Page() {
  await requireRole("carrier", "/dashboard/poslovi");

  return (
    <>
      <PageHeader title="Dogovoreni poslovi" />
      <EmptyState icon={CircleCheck} title="Još nema dogovorenih poslova" text="Kad korisnik prihvati tvoju ponudu, posao i njegov kontakt pojaviće se ovdje." />
    </>
  );
}
