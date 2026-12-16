import type { Metadata } from "next";

export const metadata: Metadata = { title: "Uslovi korištenja" };

export default function Page() {
  return (
    <>
      <h1>Uslovi korištenja</h1>
      <p>LogistiX je platforma koja spaja ljude kojima treba prevoz sa prevoznicima u Bosni i Hercegovini.</p>

      <h2>Uloga platforme</h2>
      <p>
        LogistiX nije prevoznik. Ugovor o prevozu sklapaju korisnik i prevoznik direktno, a platforma omogućava
        objavu zahtjeva, slanje ponuda i ocjenjivanje.
      </p>

      <h2>Nalozi</h2>
      <ul>
        <li>Podaci u nalogu moraju biti tačni.</li>
        <li>Ocjene se mogu ostaviti samo za dogovoren i završen posao.</li>
        <li>Zabranjeni su lažni zahtjevi, lažne ponude i lažne ocjene.</li>
      </ul>

      <h2>Cijena</h2>
      <p>Korištenje platforme je trenutno besplatno za korisnike i prevoznike.</p>

      <h2>Demo verzija</h2>
      <p>LogistiX je demo projekat. Odredbe o odgovornosti, rješavanju sporova i nadležnom sudu biće objavljene prije pravog početka rada.</p>
    </>
  );
}
