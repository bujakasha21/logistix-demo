# LogistiX: istraživanje i plan proizvoda

Datum: 10.12.2026. Ovo je radni dokument: ideja i odluke su Davorove, a istraživanje i prijedlozi služe kao podloga za odlučivanje.

## 1. Šta rade slični servisi

| Servis | Model | Šta preuzeti | Šta izbjeći |
|---|---|---|---|
| **uShip** (SAD) | Korisnik objavi pošiljku, a prevoznici šalju ponude (obrnuta aukcija). Za neke kategorije postoji i trenutna cijena. | Objava zahtjeva → ponude; ocjene i profil prevoznika | Ne provjerava prevoznike, a korisnik sam pregovara, što je loše za povjerenje. |
| **Shiply** (UK) | Korisnik popuni formular, a prevoznici licitiraju. | Kratak formular, a ponude stižu same | Ponude stižu mailom, pa ih je teško uporediti. Kod nas ponude moraju biti na jednom ekranu, jedna pored druge. |
| **Thumbtack / Bark** | Zahtjev → ponude, a pružalac plaća lead | „Postavi pitanja → dobij ponude“ | Bark ima loše ocjene zbog lošeg kvaliteta leadova i cijene, jer pružaoci plaćaju i za loše zahtjeve. |
| **TaskRabbit** | Korisnik pregleda profile, vidi cijenu i odmah rezerviše. | Pregledanje profila i direktan kontakt | Radi samo za standardne usluge sa fiksnom cijenom. |
| **Halo Oglasi / eMajstor** (region) | Mali oglasi prevoznika, a eMajstor upit šalje zainteresovanim prevoznicima. | Lokalni jezik i kategorije: selidbe, kombi prevoz, cijena po km | Haos u oglasima, nema poređenja, nema provjerenih ocjena. **To je naša prilika.** |

Zaključak: prevoz u BiH je posao koji se svaki put razlikuje (koliko stvari, sprat, lift, udaljenost). Zato je **zahtjev → ponude** prirodan glavni tok, a pregledanje prevoznika je dodatak.

## 2. Kako spojiti korisnika i prevoznika (prijedlog: oba smjera, jedan tok)

**Glavni tok: korisnik objavi zahtjev, prevoznici šalju ponude**
1. Korisnik u 3 koraka objavi zahtjev: šta (kategorija i veličina), odakle → dokle, kada.
2. Sistem obavijesti prevoznike čije **područje** pokriva polazište ili odredište i čije **vozilo/nosivost** odgovara.
3. Prevoznici šalju ponude (cijena u KM, termin, napomena). Korisnik vidi sve ponude **jednu pored druge**: cijena, ocjena, broj završenih poslova, vrijeme odgovora.
4. Korisnik prihvati jednu ponudu → posao je **dogovoren** i tek tada obje strane vide telefon.

**Dodatni tok: korisnik bira prevoznika**
- Katalog prevoznika sa filterima (grad, tip vozila, nosivost) i mapom.
- Na profilu prevoznika dugme **„Zatraži ponudu“** pravi isti zahtjev, samo upućen tom prevozniku. Tako ne postoje dva sistema, nego jedan zahtjev koji može biti javan ili privatan.

**Prevoznik traži ture**
- „Ture u mom području“: lista i mapa otvorenih zahtjeva, filtrirana po njegovom području i vozilima.
- Kasnije: „povratna tura“. Prevoznik upiše kad se vraća praznim kamionom (npr. Banja Luka → Sarajevo u petak), a sistem predloži zahtjeve na toj ruti. Prevoznik tako jeftinije vozi, a korisnik plaća manje.

**Statusi zahtjeva**
`Otvoren → Ima ponuda → Dogovoren → Završen → Ocijenjen` (i `Otkazan` / `Istekao`)

## 3. Ocjene i povjerenje

- Ocjena (1–5 i komentar) je moguća **samo za posao koji je bio dogovoren i označen kao završen**. To je Davorovo pravilo i ono je ključno za povjerenje.
- **Prijedlog:** dvosmjerne i „slijepe“ ocjene, kao na Airbnb-u. I prevoznik ocjenjuje korisnika, a ocjene se objave tek kad obje strane ocijene ili prođe 14 dana. Tako niko ne ocjenjuje iz osvete.
- Prevoznik može jednom javno odgovoriti na komentar.
- Znakovi povjerenja na profilu: ✔ potvrđen telefon, ✔ potvrđena firma (JIB/ID broj, ručna provjera), broj završenih poslova, prosječno vrijeme odgovora, „član od“.
- Kontakt podaci su skriveni dok se posao ne dogovori, da se dogovor ne bi selio van platforme (zaobilaženje platforme, poznat problem marketplace-a).

## 4. Podaci pri registraciji

**Korisnik (treba mu prevoz):** ime, email ili Google/Facebook, telefon (traži se tek kad objavi prvi zahtjev), grad. Što manje polja na startu.

**Prevoznik:** kraći čarobnjak u 4 koraka, a profil se može dopuniti kasnije:
1. **Ko si:** fizičko lice ili firma, naziv, telefon, grad (baza), slika ili logo.
2. **Vozila:** tip (kombi, kamion, kamion sa ceradom, šleper, auto-prikolica, hladnjača), nosivost (kg), zapremina (m³), dimenzije tovarnog prostora, hidraulična rampa/lift. Može više vozila.
3. **Područje:** na mapi bira grad i radijus (npr. 50 km) ili označi kantone/regije. Na startu samo BiH.
4. **Usluge:** selidbe, utovar i istovar (broj radnika), demontaža i montaža namještaja, pakovanje, odvoz šuta i otpada.

Mapa: **Leaflet + OpenStreetMap** je besplatno i bez kartice. Adrese u koordinate pretvara Nominatim (ima ograničenje zahtjeva) ili Photon. Google Maps tek ako zatreba.

## 5. Prijava: Google, Facebook, email

**Preporuka: Better Auth u Next.js-u, a FastAPI provjerava JWT.**
- Better Auth si već koristio u Dvaput-u. Ima email i lozinku, Google, Facebook, potvrdu emaila, reset lozinke i sesije.
- Better Auth drži svoje tabele (`user`, `session`, `account`, `verification`) u istoj PostgreSQL bazi.
- Svoje tabele (profili, vozila, zahtjevi, ponude, ocjene) radiš u **FastAPI-ju sa SQLAlchemy i Alembicom**. Tu je glavni dio učenja Pythona.
- Veza: Better Auth JWT plugin izdaje token, a FastAPI ga provjerava preko JWKS (`/api/auth/jwks`) i iz njega čita `user_id`. Alembic mora ignorisati Better Auth tabele.
- Alternativa: cijela prijava u FastAPI-ju (npr. `fastapi-users` + OAuth). Više Pythona, ali dosta više posla i sigurnosnih zamki (reset lozinke, potvrda maila, CSRF). Ne preporučujem za start.

**Šta treba otvoriti:**
- **Google:** projekat u Google Cloud Console → OAuth consent screen → OAuth Client ID (Web). Za razvoj je redirect `http://localhost:3000/api/auth/callback/google`.
- **Facebook:** Meta for Developers → app sa „Facebook Login“ use case. **`email` i `public_profile` ne traže App Review**, a za nove consumer appove su automatski odobreni. Treba javni **URL politike privatnosti** i **URL ili uputstvo za brisanje podataka**, pa je prvo treba napraviti stranicu `/privatnost`. Neki FB nalozi nemaju email, pa tada tražimo email ručno.
- **Email/lozinka:** potvrda emaila i reset lozinke traže slanje maila. Za razvoj se link ispisuje u konzolu, a za produkciju treba Resend ili neki SMTP.

**Uloga poslije prijave:** kod Google/FB prijave ne znamo da li je osoba korisnik ili prevoznik. Zato je prvi ekran poslije prve prijave **„Ja sam: Trebam prevoz / Ja sam prevoznik“**, a prevoznik zatim ide u čarobnjak.

## 6. Početna stranica (prijedlog sekcija)

1. **Hero:** jedna rečenica šta je LogistiX + dva velika dugmeta: **„Trebam prevoz“** i **„Ja sam prevoznik“**. Pored toga mini forma „Odakle → Dokle → Pronađi prevoz“ da korisnik krene odmah.
2. **Kako radi:** 3 koraka, sa prekidačem *Za korisnike / Za prevoznike*.
3. **Šta prevozimo:** kartice kategorija (selidbe, namještaj, bijela tehnika, građevinski materijal, vozila, palete i roba, odvoz otpada).
4. **Gdje poslujemo:** mapa BiH sa gradovima u kojima ima prevoznika.
5. **Brojke:** broj prevoznika, završenih poslova, prosječna ocjena, gradova. ⚠️ **Samo stvarni brojevi iz baze.** Dok ih nema, sekcija se ne prikazuje ili pokazuje „Budi među prvim prevoznicima“. Izmišljeni brojevi i lažni utisci su neetični i ruše povjerenje.
6. **Zašto LogistiX:** provjereni prevoznici, ocjene samo od stvarnih poslova, besplatno za korisnike, ponude na jednom mjestu.
7. **Utisci:** samo stvarne ocjene, a do tada se sekcija ne prikazuje.
8. **Poziv prevoznicima:** „Pronađi ture u svom području, bez provizije na startu“.
9. **Česta pitanja** i footer (kontakt, privatnost, uslovi korištenja).

## 7. Dashboard (prvi kostur)

**Korisnik:** Moji zahtjevi (status, broj ponuda) · Ponude (poređenje) · Poruke (kasnije) · Ocijeni završen posao · Profil.

**Prevoznik:** Ture u mom području · Moje ponude · Dogovoreni poslovi · Vozila · Područje (mapa) · Moje ocjene · Profil.

Zajedničko: bočni meni na desktopu, donja navigacija na mobitelu. Prazna stanja sa jasnim sljedećim korakom („Još nemaš zahtjeva, objavi prvi“).

## 8. UX pravila

- Mobitel prvo, jer većina korisnika i skoro svi prevoznici dolaze sa telefona.
- Zahtjev se objavi za manje od 60 sekundi: 3 koraka, sa unaprijed ponuđenim veličinama („garsonjera“, „dvosoban stan“, „nekoliko komada namještaja“).
- Bez obavezne registracije dok korisnik ne objavi zahtjev. Forma se popunjava prije prijave, a prijava dolazi tek na kraju.
- Jezik: jednostavan, ijekavica, valuta **KM**, datumi `dd.mm.gggg.`
- Pristupačnost: pravi `<label>`, kontrast, tastatura, ne oslanjati se samo na boju.

## 9. Faze

- **Faza 1 (sada):** početna stranica, prijava i registracija (email, Google, Facebook), izbor uloge, čarobnjak za prevoznika (bez mape ili sa jednostavnom mapom), kostur dashboarda za obje uloge, PostgreSQL + Alembic.
- **Faza 2:** zahtjevi i ponude u bazi (umjesto memorije), ture u području, prihvatanje ponude, statusi.
- **Faza 3:** ocjene, katalog prevoznika sa mapom, obavještenja (mail/SMS/push).
- **Faza 4:** poruke, povratne ture, provjera firmi, naplata ili provizija.

## 10. Odluke (Davor, 10.12.2026.)

1. Prevoznik: fizičko lice **i** firma/obrt (firma dobija oznaku poslije provjere JIB/ID).
2. Besplatno za sve na startu, a naplata dolazi u kasnijoj fazi.
3. Samo BiH.
4. Dvosmjerne slijepe ocjene (objava kad obje strane ocijene ili za 14 dana).
5. Facebook prijava u Fazi 1.
6. Boje: tamnoplava (nijanse), žuta/narandžasta akcent, bijela.

## Izvori

- [uShip: How it works](https://connect.uship.com/faqs/), [uShip vs Shiply](https://connect.uship.com/uship-vs-shiply/), [FreightWaves uShip review](https://www.freightwaves.com/checkpoint/uship-review/), [MoveBuddha Shiply review](https://www.movebuddha.com/?p=17248)
- [Sharetribe: website like Thumbtack](https://www.sharetribe.com/how-to-build/website-like-thumbtack/), [Sharetribe: website like Bark](https://www.sharetribe.com/create/how-to-build-website-like-bark.com.md), [G2: Bark vs Thumbtack](https://www.g2.com/compare/bark-com-vs-thumbtack)
- [Halo Oglasi: transport i selidbe](https://www.halooglasi.com/usluge/transport-i-selidbe), [eMajstor: prijevozi BiH](https://www.emajstor.hr/imenik/prijevozi/bosna)
- [Meta: Facebook Login permissions review](https://developers.facebook.com/documentation/facebook-login/guides/permissions/review), [Meta: access levels](https://developers.facebook.com/documentation/development/graph-api/overview/access-levels)
- [Google: authenticate with a backend server](https://developers.google.com/identity/sign-in/web/backend-auth)
