import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Politika privatnosti" };

export default function Page() {
  return (
    <>
      <h1>Politika privatnosti</h1>
      <p>Ovdje objašnjavamo koje podatke LogistiX prikuplja, zašto i kako ih možeš obrisati.</p>

      <h2>Koje podatke prikupljamo</h2>
      <ul>
        <li>Podatke naloga: ime, email adresu i, ako se prijaviš preko Googlea ili Facebooka, javnu sliku profila.</li>
        <li>Podatke koje sam upišeš: telefon, grad, zahtjeve za prevoz, poruke, ocjene i prijave drugih korisnika, a prevoznici i vozila, područje rada i najavljene vožnje.</li>
        <li>Tehničke podatke potrebne za prijavu (sesija, IP adresa, preglednik).</li>
      </ul>

      <h2>Zašto ih koristimo</h2>
      <p>Da bismo spojili korisnike i prevoznike, prikazali ponude i ocjene i omogućili prijavu na nalog.</p>

      <h2>Ko vidi tvoje podatke</h2>
      <p>Telefon je vidljiv drugoj strani tek kad dogovorite posao. Podatke ne prodajemo.</p>
      <p>Administrator vidi naloge, zahtjeve, dogovorene cijene i prijave koje korisnici pošalju. Ako prijaviš nekoga iz razgovora, administrator vidi i taj razgovor, a ostale ne. O prijavi može pisati i tebi i prijavljenoj osobi, ali joj ne govori ko ju je prijavio. Slike koje pošalješ kao dokaz vidiš samo ti i administrator.</p>

      <h2>Brisanje podataka</h2>
      <p>
        Uputstvo je na stranici <Link href="/brisanje-podataka" className="underline">Brisanje podataka</Link>.
      </p>

      <h2>Kontakt</h2>
      <p>LogistiX je demo projekat i nije registrovana firma. Podaci ispod su test podaci, ne stvarni kontakt.</p>
      <p>LogistiX Test, Test ulica 1, 71000 Sarajevo, kontakt@logistix.test</p>
    </>
  );
}
