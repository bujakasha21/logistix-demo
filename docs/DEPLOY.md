# Deploy na Vercel (besplatno, za demo)

Sve na besplatnim planovima: **dva Vercel projekta** iz istog GitHub repoa, **Neon** Postgres
(kroz Vercel Marketplace) i **Vercel Blob** za slike. Hobby plan je samo za nekomercijalnu upotrebu.

| Dio | Vercel projekat | Root Directory |
|---|---|---|
| Next.js (sajt + prijava) | `logistix-web` | `frontend` |
| FastAPI | `logistix-api` | `backend` (ulaz je `index.py`) |

Šta je u kodu već prilagođeno serverless okruženju:
- slike idu u privatni Blob kad postoji `BLOB_READ_WRITE_TOKEN`, a adrese ostaju `/api/...` (lokalno disk);
- mailovi se šalju prije nego API odgovori (na Vercelu se funkcija gasi čim odgovori);
- obje aplikacije rade u Frankfurtu (`regions` u `vercel.json`), pored baze; iz SAD je svaki upit oko 0,1 s sporiji;
- API drži konekcije najviše minut i provjerava ih prije upotrebe (`VERCEL=1`, `app/db.py`), a `postgres://` adresu
  baze sam pretvara u `postgresql+psycopg://`.

## 1. Vercel nalog i baza
1. vercel.com → prijava GitHubom → dozvoli pristup repou `logistix-demo`.
2. Storage → Create → **Neon** (Postgres), free plan, regija Frankfurt. Dobiješ `DATABASE_URL`.
3. Storage → Create → **Blob**. Dobiješ `BLOB_READ_WRITE_TOKEN`.

## 2. Projekat `logistix-web` (frontend)
New Project → repo → Root Directory `frontend`. Poveži mu Neon bazu i Blob store (Storage → Connect).
Environment Variables:

| Ime | Vrijednost |
|---|---|
| `NEXT_PUBLIC_API_URL` | adresa API projekta, npr. `https://logistix-api.vercel.app` |
| `BETTER_AUTH_URL` | adresa ovog projekta, npr. `https://logistix-web.vercel.app` |
| `BETTER_AUTH_SECRET` | nova vrijednost: `openssl rand -base64 32` (ne ona lokalna) |
| `DATABASE_URL` | dolazi sa Neon povezivanjem |
| `BLOB_READ_WRITE_TOKEN` | dolazi sa Blob povezivanjem |
| `SMTP_USER`, `SMTP_PASS` | po želji; bez njih mailovi za potvrdu ne idu, pa se niko ne može registrovati |

## 3. Projekat `logistix-api` (backend)
New Project → isti repo → Root Directory `backend`. Poveži istu Neon bazu.

| Ime | Vrijednost |
|---|---|
| `DATABASE_URL` | ista Neon baza |
| `AUTH_URL` | adresa web projekta (odatle API čita ključeve za JWT) |
| `ALLOWED_ORIGINS` | adresa web projekta |
| `APP_URL` | adresa web projekta (linkovi u mailovima) |
| `ADMIN_EMAILS` | tvoj mail |
| `SMTP_USER`, `SMTP_PASS` | isto kao gore |
| `VAPID_PRIVATE_KEY` | ključ za obavještenja na telefonu; napravi ga jednom: `cd backend && .venv/bin/python -m scripts.vapid_key`. Bez njega su isključena, a novi ključ ih isključi svima |

## 4. Tabele u novoj bazi (jednom, sa svog računara)
Redoslijed je bitan: Better Auth pravi `user`, a naše tabele se na nju vežu.
```bash
cd frontend && DATABASE_URL="<neon url>" npm run auth:migrate
cd backend && DATABASE_URL="<neon url>" .venv/bin/alembic upgrade head
```
(`auth:migrate` traži da se `import "server-only"` u `src/lib/mail.ts` privremeno zakomentariše.)

Poslije prve registracije: `DATABASE_URL="<neon url>" ADMIN_EMAILS=<mail> .venv/bin/python -m scripts.make_admin <mail>`.
Demo podaci po želji: `DATABASE_URL="<neon url>" .venv/bin/python -m scripts.seed_demo --carrier <mail prevoznika>`.

## Šta nije automatski
- Nove migracije: `alembic upgrade head` sa Neon adresom **prije** pusha na `main`, jer push odmah pušta kod live.
- Cijene goriva preuzima Vercel cron svako jutro (`/cron/fuel-prices`); ručno: `scripts.fetch_fuel_prices` sa `DATABASE_URL` na Neon.
- Vercel prvi zahtjev poslije pauze budi funkciju, pa traje sekundu-dvije duže.
