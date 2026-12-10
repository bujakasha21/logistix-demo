import type { Metadata } from "next";

export const metadata: Metadata = { title: "Brisanje podataka" };

export default function Page() {
  return (
    <>
      <h1>Brisanje podataka</h1>
      <p>Možeš zatražiti da obrišemo tvoj nalog i sve podatke vezane za njega, uključujući i prijavu preko Facebooka.</p>
      <h2>Kako</h2>
      <ul>
        <li>Pošalji email na [DOPUNI: kontakt email] sa adrese kojom si registrovan/a, uz naslov „Brisanje naloga“.</li>
        <li>Nalog i podatke brišemo u roku od 30 dana i javljamo ti kad je gotovo.</li>
        <li>Ako si se prijavio/la preko Facebooka, LogistiX možeš ukloniti i u Facebook postavkama pod „Aplikacije i web stranice“.</li>
      </ul>
    </>
  );
}
