import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";

export const metadata: Metadata = { title: "Brisanje podataka" };

export default async function Page({ searchParams }: PageProps<"/brisanje-podataka">) {
  const done = "obrisano" in (await searchParams);
  return (
    <>
      {done && (
        <div className="mb-8">
          <Alert tone="success">Nalog je obrisan.</Alert>
        </div>
      )}
      <h1>Brisanje podataka</h1>
      <p>Nalog i podatke vezane za njega brišeš sam/a, odmah, bez slanja zahtjeva. Važi i za prijavu preko Googlea i Facebooka.</p>
      <h2>Kako</h2>
      <ol className="mt-4 space-y-2 text-navy-700 [&>li]:!list-decimal">
        <li>
          Prijavi se i otvori <Link href="/dashboard/profil" className="underline">Profil</Link>.
        </li>
        <li>Na dnu stranice izaberi „Pošalji link za brisanje“.</li>
        <li>Otvori link iz maila i potvrdi. Link važi jedan sat.</li>
      </ol>
      <h2>Šta se briše</h2>
      <p>Profil, telefon, slike, vozila, zahtjevi, ponude, obavještenja i poruke koje si napisao/la.</p>
      <h2>Šta ostaje</h2>
      <p>
        Završeni poslovi pripadaju i drugoj strani, pa kod nje ostaju ruta, dan, cijena i brojčana ocjena. Umjesto tvog imena piše „Obrisan korisnik“ ili „Obrisan
        prevoznik“.
      </p>
      <h2>Kad brisanje mora sačekati</h2>
      <p>Ako imaš dogovoren prevoz, nalog možeš obrisati kad taj dan prođe, jer druga strana računa na tebe.</p>
      <h2>Facebook</h2>
      <p>LogistiX možeš ukloniti i u Facebook postavkama, pod „Aplikacije i web stranice“.</p>
    </>
  );
}
