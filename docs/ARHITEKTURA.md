# LogistiX: plan, arhitektura i šta fali (od A do Š)

Datum: 14.12.2026. Spaja ChatGPT blueprint (razgovor „Project First Učenje“, 14.12.) sa `docs/PLAN.md` i sa stvarnim stanjem koda.
ChatGPT misli da su zahtjevi još u Python listi; to nije tačno. Baza, prijava, uloge i ponude već rade, pa ovaj dokument kreće od onoga što postoji.

---

## 1. Šta gradimo

LogistiX je platforma za BiH koja spaja **korisnika kome treba prevoz** sa **prevoznicima**. Nemamo kamione, samo spajamo dvije strane.

Glavni tok (srce aplikacije):

```
Korisnik objavi zahtjev (odakle → dokle, šta, kada)
        ↓
Prevoznici iz tog područja ga vide i šalju ponude (cijena u KM, vozilo, poruka)
        ↓
Korisnik uporedi ponude jednu pored druge i prihvati jednu
        ↓  (ostale se odbiju, tek sad obje strane vide telefon)
Prevoz se obavi → prevoznik označi „završeno“ → korisnik potvrdi
        ↓
Obje strane se ocijene (slijepo, objava kad obje ocijene ili za 14 dana)
```

Pravila iz `PLAN.md` ostaju: samo BiH, besplatno na startu, prevoznik može biti fizičko lice ili firma, ocjena samo poslije stvarnog posla, bez izmišljenih brojki.

## 2. Uloge

| Uloga | Šta radi | Stanje |
|---|---|---|
| **Korisnik** (customer) | objavljuje zahtjeve, dopisuje se, potvrđuje dogovor, ocjenjuje | radi |
| **Prevoznik** (carrier) | čarobnjak (ko si, vozila, područje, usluge), ture u području, ponude, dogovor u razgovoru, ocjenjuje | radi |
| **Admin** | vidi promet i sve poslove, blokira naloge, potvrđuje firme (JIB), rješava prijave (`reports`) | ima svoj meni na `/dashboard/admin`; privatne razgovore ne čita |

Jedan nalog ima jednu ulogu u isto vrijeme, a uloga se može promijeniti na profilu (`PUT /me/role`).

## 3. Arhitektura

```
Browser
  │
  ▼
Next.js 16 (frontend/)                      ← UI, forme, server actions
  ├─ Better Auth  ── tabele user/session/account/verification/jwks
  │   (email+lozinka, Google, Facebook, potvrda maila, reset lozinke, JWT)
  │
  │  HTTP + JSON, Authorization: Bearer <kratki JWT od Better Autha>
  ▼
FastAPI (backend/)                          ← poslovna pravila, jedini autoritet
  ├─ provjera JWT-a preko /api/auth/jwks
  ├─ SQLAlchemy modeli + Pydantic šeme
  └─ Alembic migracije (ignoriše Better Auth tabele)
  │
  ▼
PostgreSQL (embedded, port 5434, .pgdata/)
```

Odluke koje se razlikuju od ChatGPT prijedloga, i zašto:

| ChatGPT kaže | Mi radimo | Zašto |
|---|---|---|
| prijava u FastAPI-ju (`/auth/register`, `/auth/login`) | Better Auth u Next.js-u, FastAPI provjerava JWT | već radi (email, Google, FB, reset); vlastita prijava je puno sigurnosnih zamki |
| UUID za sve tabele | `user_id` je string od Better Autha, ostalo integer | radi; promjena ne donosi ništa za ovu fazu |
| prefiks `/api/v1` | bez prefiksa | jedan klijent (naš frontend); verzionisanje kad dođe mobilna app |
| `api/ schemas/ models/ services/` folderi | `routers/`, `models.py`, `schemas.py` | dovoljno za ovu veličinu; `services/` uvodimo kad router pređe ~300 linija |
| statusi OPEN / IN_PROGRESS / COMPLETED / CANCELLED | `open → has_offers → agreed → completed → rated`, plus `cancelled`, `expired` | već u bazi, detaljniji |

## 4. Podaci (šta je u bazi)

| Tabela | Ključna polja | Stanje |
|---|---|---|
| `profiles` | user_id, role, phone, city | ✅ |
| `carrier_profiles` | tip, naziv, JIB, `company_verified`, baza + radijus, usluge, korak čarobnjaka | ✅ |
| `vehicles` | tip, naziv, slika, nosivost, zapremina, dimenzije, lift, potrošnja | ✅ |
| `requests` | kategorija, opis, odakle/dokle + koordinate, period od–do, veličina, težina, budžet, sprat + lift, pomoć oko nošenja, fotografije (`photos`, do 5), status | ✅ |
| `offers` | request, carrier, vozilo, cijena KM, poruka, status, `agreed_date`, pročitano do; jedna ponuda po prevozniku po zahtjevu, jedna prihvaćena po zahtjevu | ✅ |
| `messages` | ponuda, pošiljalac, vrsta (tekst / sistem / prijedlog), cijena + dan za prijedlog, status prijedloga | ✅ |
| `fuel_prices` | dnevne cijene goriva (dashboard prevoznika) | ✅ |
| `reviews` | ponuda, autor, o kome, da li je obavljeno, 1–5, komentar; objava računata (obje strane ili 14 dana) | ✅ |
| `reports` | ko, koga, razlog, opis, uz koji zahtjev ili ponudu, status (otvorena / riješena / odbačena) | ✅ |
| `notifications` | user, tip, naslov, tekst, link, `read_at`; isti tekst ide i mailom (backend, poslije commita) | ✅ |

## 5. API (šta postoji)

```
Profil      GET/PATCH /me/profile · POST/PUT /me/role · GET /me/stats
Prevoznik   GET/PATCH /me/carrier-profile · GET/POST/PUT/DELETE /me/vehicles · GET/POST/DELETE /me/trips
Katalog     GET /carriers
Zahtjevi    GET /requests/mine · /requests/open · /requests/nearby · POST /requests
            GET /requests/{id}
Ponude      POST/GET /requests/{id}/offers · POST /offers/{id}/accept|reject|withdraw · GET /me/offers
Analitika   GET /me/carrier-stats · /fuel-prices/latest · /requests/{id}/return-trips
Javno       GET /stats/public
Dogovor     GET /me/conversations · /me/unread · GET/POST /offers/{id}/messages
Ocjene      GET /me/reviews · /me/reviews/due · POST /offers/{id}/review
Prijave     POST /reports
Nalog       GET /me/deletion · DELETE /me (zove ga Better Auth `beforeDelete`)
Admin       GET /admin/overview · /admin/jobs · /admin/reports
Raspored    GET /cron/fuel-prices · /cron/reminders (Vercel, jednom dnevno)
```

Testovi: `pytest` (API), `npm test` (Vitest), `npm run test:e2e` (glavni tok u Chromeu).

## 6. Šta fali (po važnosti)

> **Stanje 16.12.2026.:** sve stavke A–F su gotove, osim `docker-compose` (nije potreban: lokalno radi `npm run dev`, live je Vercel + Neon) i slanja maila sa LogistiX domene. Završetak posla ne ide preko dugmeta „Prevoz obavljen“, nego preko ocjene: dan poslije dogovorenog dana obje strane odgovore „da li je prevoz obavljen?“ i ocijene jedna drugu. Dogovor se ne prihvata automatski: ponuda postaje dogovor tek kad jedna strana u razgovoru predloži cijenu i dan, a druga potvrdi.

### A. Rupe u postojećem toku (bug ili rizik)
1. **Prihvatanje ponude nije zaključano.** Dva istovremena „Prihvati“ na isti zahtjev mogu proći oba. Treba `SELECT … FOR UPDATE` na zahtjevu + test.
2. **Zahtjev se ne može otkazati ni izmijeniti.** Status `cancelled` postoji, endpoint ne.
3. **`expired` se nigdje ne postavlja.** Zahtjev kome je prošao datum ostaje otvoren.

### B. Kraj toka (bez ovoga ciklus nije zatvoren)
4. **Završetak posla:** prevoznik „Prevoz obavljen“ → korisnik „Potvrđujem“ → `completed`. Ako korisnik ne reaguje 7 dana, automatski se potvrdi.
5. **Ocjene:** tabela `reviews`, dvosmjerne i slijepe, objava kad obje strane ocijene ili za 14 dana. Stranica „Ocjene“ sad je samo prazno stanje.
6. **Prosječna ocjena i broj završenih poslova** na kartici ponude i profilu prevoznika.

### C. Bolji zahtjev i povjerenje
7. Nova polja na zahtjevu (opis, veličina, težina, budžet) i fotografije tereta.
8. Javni profil prevoznika (`/prevoznik/[id]`): vozila, područje na mapi, ocjene, „član od“.
9. „Zatraži ponudu“ sa profila prevoznika = privatni zahtjev samo za njega.

### D. Obavještenja
10. Tabela `notifications` + zvonce u dashboardu: nova ponuda, prihvaćena / odbijena ponuda, završetak, nova ocjena.
11. Mail za ista ta događanja (mail sistem već postoji u `lib/mail.ts`).

### E. Admin
12. Admin uloga (polje na profilu, ne treća „prava“ uloga): lista korisnika, blokiranje, potvrda JIB-a (`company_verified`).

### F. Kvalitet i deploy
13. Frontend testovi (Vitest za `lib/`, Playwright za glavni tok: zahtjev → ponuda → prihvatanje → završetak → ocjena).
14. Ograničenje broja pokušaja (prijava, slanje ponuda).
15. `docker-compose` (API + Postgres), deploy frontenda i backenda, HTTPS, pravi SMTP sa LogistiX domenom.

### Kasnije (ne sad)
Poruke između korisnika i prevoznika, SMS, naplata/provizija, region, mobilna aplikacija.

## 7. Redoslijed implementacije (grana po stavci)

| # | Grana | Šta | Gotovo kad |
|---|---|---|---|
| 1 | `fix/accept-lock` ✅ | zaključavanje pri prihvatanju (A1) | test sa dva prihvatanja: drugi dobije 409 |
| 2 | `feature/request-lifecycle` ✅ | otkazivanje, izmjena dok nema ponuda, `expired` (A2, A3) | dugmad u „Moji zahtjevi“, testovi pravila |
| 3+4 | `feature/messages-agreement` ✅ | poruke, dogovor cijene i dana, ocjene dan poslije (B4–B6) | obje strane potvrde dogovor, slijepe ocjene, prosjek na ponudi |
| 5 | `feature/request-details` ✅ | nova polja + fotografije (C7) | sva nova polja su neobavezna, forma ostaje brza |
| 6 | `feature/carrier-public-profile` ✅ | javni profil + privatni zahtjev (C8, C9) | privatni zahtjev vidi i nudi samo izabrani prevoznik |
| 7 | `feature/notifications` ✅ | zvonce + mail (D10, D11) | ponuda, privatni zahtjev, prijedlog, dogovor, odbijanje, ocjena; mail tek poslije commita, nikad na .test |
| 8 | `feature/admin` ✅ | admin (E12) | `is_admin` na profilu (daje se samo skriptom `scripts.make_admin`), blokada = 423 na svakom endpointu + otkaz otvorenog, potvrda JIB-a |
| 9 | `chore/tests-deploy`, `feature/fuel-cron` ✅ | testovi, limiti, deploy (F13–F15) | Vercel + Neon u Frankfurtu (`docs/DEPLOY.md`); limit prijave po IP-u radi i live (Vercel prepiše lažni X-Forwarded-For, provjereno 16.12.2026), akcije po nalogu (`rate_events`), cijene goriva svaki dan preko Vercel crona |
| 10 | `feature/delete-account` ✅ | brisanje naloga iz profila | link na mail + dugme; otvoreno se briše, završeni poslovi prelaze na zajednički red `deleted-user` (`app/deletion.py`); dogovoren prevoz mora prvo proći |
| 11 | `feature/new-ride-alerts` ✅ | prevoznik sazna za novu turu | javni zahtjev ide u zvonce prevoznicima kojima je u krugu, koji voze tu vrstu tereta i mogu ponijeti težinu (`app/matching.py`); mail dobije najviše 10 najbližih, a isključuje se u profilu (`ride_mails`) |
| 12 | `feature/job-reminders` ✅ | podsjetnici (`app/reminders.py`) | dan prije prevoza obje strane dobiju podsjetnik, a dan poslije poziv da ocijene; zvonce + mail, svaki samo jednom |
| 13 | `feature/empty-trips` ✅ | povratna tura (`empty_trips`) | prevoznik najavi praznu vožnju, vidi otvorene zahtjeve na tom putu i tim danima (zaobilazak do 40 % puta, najviše 60 km zračno), a za nove dobije obavještenje i kad su van njegovog kruga |
| 14 | `feature/phone-app` ✅ | LogistiX na telefonu | manifest + ikonice (instalacija na početni ekran, dugme na profilu), slika za dijeljenje linka (`opengraph-image.jpg`) |
| 15 | `feature/report-chat` ✅ | Dokazi uz prijavu | `report_messages`: admin odvojeno piše i onom ko je prijavio i prijavljenom, slike kao dokaz (privatne), činjenice o nalozima |
| 16 | `feature/small-photos` ✅ | Slike s telefona | `lib/upload-image.ts`: preglednik smanji svaku sliku (najviše 2400 px) i skine podatke o lokaciji prije slanja |
| 17 | `feature/payload-cold-urgent` ✅ | Nosivost, hlađeno, hitno | Vozilo bira klasu nosivosti (do 3,5 t, 3,5–7,5 t, 7,5–12 t, preko 12 t); tura "Hlađeno i smrznuto" ide samo prevoznicima s hladnjačom; hitan zahtjev je prvi na listi i u obavještenju (`matching.py`) |
| 18 | `feature/auction` | Licitacija | Korisnik pri objavi bira licitaciju od 24 h, 48 h ili 3 dana; budžet je početna cijena. Prevoznici vide najnižu ponudu bez imena i spuštaju svoju (`/offers/{id}/lower`); ko je bio najniži dobije obavještenje "outbid". Poslije roka nema novih ponuda; korisnik bira bilo koju (`offers.py`) |
| 19 | `feature/tracking` | Praćenje ture | U posebnom tabu (Ture → Praćenje za prevoznika, meni Praćenje za korisnika) prevoznik označava korake (krenuo, utovareno, na putu, istovareno; samo naprijed) i po želji dijeli lokaciju telefona dok je stranica otvorena. Korisnik vidi vremensku liniju, rutu po putu i vozilo na mapi (osvježava se svakih 30 s); zvonce za svaki korak, mail za utovar i istovar. Poslije istovara obje strane još 24 h vide potvrdu „Roba je istovarena“ (animacija, `Delivered.tsx`) sa XP poenima: 100 po poslu + 1 po km, nivo na svakih 500, računa se iz istovarenih poslova i ne čuva se u bazi (`lib/xp.ts`), a lokacija se briše (`tracking.py`, `routers/tracking.py`) |
| 20 | `feature/roadside-help` | Pomoć na putu | Stranica za prevoznike (`/dashboard/pomoc`): pozivi jednim dodirom (BIHAMK 1282, AMS RS 1285, 122, 123, 124; `lib/roadside.ts`) i njegova lokacija, koja ostaje na telefonu. Dok je tura u toku može prijaviti zastoj (`POST/DELETE /offers/{id}/problem`, najviše 10 na sat); korisnik dobije zvonce i mail i vidi zastoj u Praćenju dok prevoznik ne nastavi ili ne označi sljedeći korak |
| 21 | `feature/english` | Engleski jezik | Globus pored teme prebacuje na engleski i nazad i pamti izbor u kolačiću `lang`; adrese stranica ostaju iste, a prvi dolazak je uvijek na našem. Naš tekst ostaje u kodu i on je ključ: `t("Nova tura")`, a engleski je u `frontend/src/lib/i18n/en` i `backend/app/english.py`. Greške API-ja idu po jeziku zahtjeva (`Accept-Language`), a obavještenja i mailovi po jeziku koji je primalac zadnji koristio (`profiles.language`). Linije u razgovoru čuvaju se na oba jezika. Admin i pravne stranice ostaju na našem. Testovi (`i18n.test.ts`, `test_language.py`) padnu kad nekom tekstu fali engleski |

Svaka stavka: backend (model → migracija → šema → router → pytest), zatim frontend, provjera u browseru, commit tek kad Davor kaže.
