# Prompt za izradu: LogistiX, Faza 1

> Kopiraj sve ispod linije u novu poruku Claudeu (u ovom repou). Odluke na dnu su popunjene.

---

Radimo na **LogistiX-u** (`~/Desktop/logistix-demo`). To je platforma koja u Bosni i Hercegovini spaja ljude kojima treba prevoz sa prevoznicima. Ideja i arhitektura su moje. Pročitaj `docs/PLAN.md` prije početka, jer su tamo istraživanje i odluke. Ovo je **Faza 1**.

## Stack (ne mijenjati bez pitanja)
- `frontend/`: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4. **Prije pisanja koda čitaj `frontend/node_modules/next/dist/docs/`** jer je Next 16 drugačiji (vidi `frontend/AGENTS.md`).
- `backend/`: Python 3.14, FastAPI, Pydantic, **SQLAlchemy 2 + Alembic**, PostgreSQL.
- Prijava: **Better Auth** u Next.js-u (email/lozinka, Google, Facebook) + JWT plugin. FastAPI provjerava token preko JWKS-a (`/api/auth/jwks`) i čita `user_id`.
- Baza: PostgreSQL lokalno preko `embedded-postgres` npm paketa (Docker nemam), port **5434**, skripta `npm run db` u `frontend/`, isto kao u mom Dvaput projektu. Better Auth tabele pravi Better Auth CLI, a domenske tabele pravi Alembic. Alembic `include_object` mora ignorisati Better Auth tabele.
- Mapa: Leaflet + OpenStreetMap (react-leaflet), bez Google Maps.

## Pravila rada
- **Commiti bez ikakve Claude atribucije** (bez `Co-Authored-By`, bez „Generated with“). Commit i push samo kad ja kažem.
- Python dio (modeli, Alembic migracije, rute, JWT provjera) mi **objasni i napravi kostur**. Ključne dijelove pišem ja, a ti pregledaš. Frontend i rutinske stvari radi direktno.
- UI je na našem jeziku (ijekavica), valuta KM, datumi `dd.mm.gggg.` Kod, nazivi fajlova i commit poruke na engleskom, a nazivi polja u bazi i API-ju na engleskom (`pickup_city`, ne `polaziste`). Postojeće `polaziste/odrediste` prebaciti na engleski uz migraciju.
- Mobitel prvo. Provjeri na 375, 768, 1280 i 1440 px.
- **Nikakvi izmišljeni podaci na stranici**: brojke i utisci samo iz baze. Dok ih nema, sekcija se ne prikazuje ili prikazuje poziv („Budi među prvim prevoznicima“).
- Tajne samo u `.env.local` / `backend/.env`, a u repou samo `.env.example`.
- **Na početku otvori projekat u VS Code-u (`code ~/Desktop/logistix-demo`)** i pokreni bazu, API i frontend uživo (launch config `logistix-api` / `logistix-web`), da gledam promjene dok radiš.

## Šta napraviti

### 1. Baza i backend temelj
- embedded-postgres skripta, `DATABASE_URL` u `.env.example`, SQLAlchemy engine/session, Alembic init.
- Modeli:
  - `profiles` (user_id FK na Better Auth `user`, role: `customer`|`carrier`, phone, city, created_at)
  - `carrier_profiles` (user_id, type: `individual`|`company`, company_name, company_id_number, company_verified bool, base_city, base_lat, base_lng, radius_km, services[])
  - `vehicles` (carrier_id, type, payload_kg, volume_m3, length_cm, width_cm, height_cm, has_lift bool)
  - postojeći `requests` prebaciti u tabelu, polja na engleskom
- FastAPI dependency `get_current_user` koji provjerava Better Auth JWT preko JWKS-a.
- Rute: `GET/PUT /me/profile`, `POST /me/role`, `GET/PUT /me/carrier-profile`, `GET/POST/DELETE /me/vehicles`, `GET /stats/public` (stvarni brojevi za početnu).
- pytest za JWT provjeru i za rute profila.

### 2. Prijava i registracija (`/prijava`, `/registracija`)
- Better Auth: email + lozinka (potvrda emaila i reset lozinke; u razvoju se link ispisuje u konzolu), Google, Facebook.
- Jedan ekran sa tabovima *Prijava / Registracija*: velika dugmad „Nastavi sa Google“ i „Nastavi sa Facebook“, ispod „ili emailom“.
- Lijepe poruke o greškama na našem jeziku, stanje učitavanja na dugmadima, pokazivanje i sakrivanje lozinke.
- Ako Google ili Facebook ne vrate email, traži email ručno.
- Poslije **prve** prijave: ekran **„Ja sam: Trebam prevoz / Ja sam prevoznik“** (dvije velike kartice), pa korisnik ide na dashboard, a prevoznik u čarobnjak.
- Middleware ili proxy štiti `/dashboard/**` (provjeri kako se to radi u Next 16 docs).
- Stranice `/privatnost` i `/uslovi` (kostur teksta koji ja dopunjavam), potrebne za Facebook.
- Upiši u README tačne korake za Google Cloud Console i Meta for Developers (redirect URI-ji za localhost).

### 3. Čarobnjak za prevoznika (`/dashboard/prevoznik/postavke`)
4 koraka sa trakom napretka. Svaki korak se snima odmah, pa se može prekinuti i nastaviti:
1. Ko si (fizičko lice/firma, naziv, telefon, grad)
2. Vozila (dodaj više, tipovi iz PLAN.md, nosivost, zapremina, dimenzije, rampa)
3. Područje: Leaflet mapa, izbor grada i klizač radijusa (10–300 km) koji crta krug
4. Usluge (checkboxovi)

### 4. Početna stranica (`/`)
Sekcije po `docs/PLAN.md` §6: hero sa dva CTA-a i mini formom „Odakle → Dokle“, Kako radi (prekidač korisnik/prevoznik), Šta prevozimo, Gdje poslujemo (mapa BiH), Brojke (`/stats/public`, sakrij ako je 0), Zašto LogistiX, poziv prevoznicima, Česta pitanja (accordion), footer.
- Header: logo „LogistiX“, linkovi Kako radi / Za prevoznike / Prijava, dugme „Objavi zahtjev“. Hamburger na mobitelu.
- Izgled: čist i prozračan, jedna jaka akcentna boja (predloži 2–3 palete prije nego kreneš), dobar font sa našim slovima (č ć đ š ž), bez generičkog „AI landing page“ izgleda. Pravi SEO `metadata` i OG slika.

### 5. Kostur dashboarda (`/dashboard`)
- Layout: bočni meni na desktopu, donja navigacija na mobitelu, a stavke zavise od uloge (PLAN.md §7).
- Stranice postoje sa praznim stanjima i jasnim sljedećim korakom. Prave podatke ima samo profil i vozila.
- Postojeće `/requests` i `/requests/new` premjesti pod dashboard (`/dashboard/zahtjevi`, `/dashboard/zahtjevi/novi`) i poveži sa bazom.

## Definicija „gotovo“
- `npm run lint`, `tsc --noEmit` i `pytest` prolaze.
- Registracija emailom, potvrda, prijava, odjava i reset lozinke rade lokalno. Google radi sa mojim ključevima. Facebook radi ili je jasno napisano šta fali.
- Izbor uloge i čarobnjak snimaju u bazu, a FastAPI odbija zahtjeve bez važećeg tokena (401).
- Screenshotovi početne i dashboarda na mobitelu i desktopu.
- Na kraju kratak izvještaj: šta je urađeno, šta odstupa, šta čeka mene (ključevi, tekstovi, slike).

## Odluke (Davor, 10.12.2026.)
1. Prevoznik može biti **i fizičko lice i firma/obrt**. Firma dobija oznaku „potvrđena firma“ poslije ručne provjere JIB/ID broja (polje postoji, a provjera dolazi kasnije).
2. **Besplatno za sve** na startu, pa nema plaćanja ni provizije u Fazi 1.
3. **Samo BiH**: polazište i odredište moraju biti u BiH (geokodiranje ograničeno na `countrycodes=ba`), bez opcije „međunarodno“.
4. **Dvosmjerne slijepe ocjene**: obje strane ocjenjuju, a ocjene se objave kad obje ocijene ili za 14 dana. U Fazi 1 se ne prave, ali model to treba podržati.
5. **Facebook prijava u Fazi 1**, zajedno sa Googleom i emailom. Prave se `/privatnost` i stranica za brisanje podataka.
6. **Boje:** tamnoplava u nijansama (osnova, header, footer, tekst), žuta/narandžasta kao akcent (CTA dugmad, isticanja) i bijela (pozadine, prozračnost). Predloži 2–3 konkretne palete u tim tonovima (hex + font) i pokaži ih prije izrade početne.
