import { MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { requireProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Ponude" };

export default async function Page() {
  await requireProfile("/dashboard/ponude");

  return (
    <>
      <PageHeader title="Ponude" />
      <EmptyState icon={MessageSquare} title="Još nema ponuda" text="Kad prevoznik pošalje ponudu na tvoj zahtjev ili kad ti pošalješ ponudu, pojaviće se ovdje." />
    </>
  );
}
