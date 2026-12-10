import { Star } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { requireProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Ocjene" };

export default async function Page() {
  await requireProfile("/dashboard/ocjene");

  return (
    <>
      <PageHeader title="Ocjene" />
      <EmptyState icon={Star} title="Još nema ocjena" text="Ocjenu možeš ostaviti samo poslije dogovorenog i završenog posla. Ocjene se objave kad obje strane ocijene ili za 14 dana." />
    </>
  );
}
