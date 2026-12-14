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
| **Korisnik** (customer) | objavljuje zahtjeve, poredi i prihvata ponude, ocjenjuje | radi (bez ocjena i završetka) |
| **Prevoznik** (carrier) | čarobnjak (ko si, vozila, područje, usluge), ture u području, šalje ponude | radi (bez završetka i ocjena) |
| **Admin** | blokira naloge, potvrđuje firme (JIB), rješava prijave | **ne postoji** |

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
| `requests` | kategorija, opis tereta, odakle/dokle + koordinate, datum (od–do), status | ✅, fale polja ispod |
| `offers` | request, carrier, vozilo, cijena KM, poruka, status; jedna ponuda po prevozniku po zahtjevu | ✅ |
| `fuel_prices` | dnevne cijene goriva (dashboard prevoznika) | ✅ |
| `reviews` | request, ko ocjenjuje, koga, 1–5, komentar, `published_at` | ❌ |
| `notifications` | user, tip, tekst, link, `read_at` | ❌ |
| `request_photos` | request, putanja fajla | ❌ |

Polja koja fale na `requests`: `description` (detalji: sprat, lift), `size` (garsonjera / dvosoban / nekoliko komada…), `weight_kg`, `budget_km` (opciono), `completed_at`, `cancelled_at`.

## 5. API (šta postoji)

```
Profil      GET/PATCH /me/profile · POST/PUT /me/role · GET /me/stats
Prevoznik   GET/PATCH /me/carrier-profile · GET/POST/PUT/DELETE /me/vehicles
Katalog     GET /carriers
Zahtjevi    GET /requests/mine · /requests/open · /requests/nearby · POST /requests
            GET /requests/{id}
Ponude      POST/GET /requests/{id}/offers · POST /offers/{id}/accept|reject|withdraw · GET /me/offers
Analitika   GET /me/carrier-stats · /fuel-prices/latest · /requests/{id}/return-trips
Javno       GET /stats/public
```

Testovi: 31 pytest test prolazi (auth, profil, prevoznik, ponude, analitika).

## 6. Šta fali (po važnosti)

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
Poruke između korisnika i prevoznika, povratne ture u UI-ju (API već postoji), SMS, naplata/provizija, region, mobilna aplikacija.

## 7. Redoslijed implementacije (grana po stavci)

| # | Grana | Šta | Gotovo kad |
|---|---|---|---|
| 1 | `fix/accept-lock` | zaključavanje pri prihvatanju (A1) | test sa dva prihvatanja: drugi dobije 409 |
| 2 | `feature/request-lifecycle` | otkazivanje, izmjena dok nema ponuda, `expired` (A2, A3) | dugmad u „Moji zahtjevi“, testovi pravila |
| 3 | `feature/job-completion` | završetak posla (B4) | prevoznik označi, korisnik potvrdi, status `completed` |
| 4 | `feature/reviews` | ocjene + prosjek na profilu (B5, B6) | slijepa objava radi, stranica „Ocjene“ puna |
| 5 | `feature/request-details` | nova polja + fotografije (C7) | forma u 3 koraka i dalje ispod 60 s |
| 6 | `feature/carrier-public-profile` | javni profil + privatni zahtjev (C8, C9) | |
| 7 | `feature/notifications` | zvonce + mail (D10, D11) | |
| 8 | `feature/admin` | admin (E12) | |
| 9 | `chore/tests-deploy` | testovi, rate limit, docker, deploy (F13–F15) | |

Svaka stavka: backend (model → migracija → šema → router → pytest), zatim frontend, provjera u browseru, commit tek kad Davor kaže.
