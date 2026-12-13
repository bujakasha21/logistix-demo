import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "Stranica ne postoji" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-5 py-24">
      <p className="text-sm font-semibold text-navy-500">404</p>
      <h1 className="text-3xl font-bold text-navy-950">Ova stranica ne postoji</h1>
      <p className="text-navy-600">Možda je oglas obrisan ili je link pogrešan.</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/dashboard">Na pregled</ButtonLink>
        <ButtonLink href="/" variant="quiet">
          Na početnu
        </ButtonLink>
      </div>
    </main>
  );
}
