# LogistiX (learning project, work in progress)

A freight request board for Bosnia and Herzegovina: people who need to ship something post a request (from, to, cargo, date), and carriers browse open requests. I'm building it to learn Python and FastAPI next to the Next.js I use every day. The UI and field names are in Serbian, for the local market.

> **Status:** early prototype. PostgreSQL and sign-in (email, Google, Facebook) work locally; no deployment yet. Product plan: `docs/PLAN.md`.

## What I'm learning
- Designing a REST API in FastAPI and modelling data with Pydantic
- Running a separate Python backend behind a Next.js frontend
- Next: persistence, migrations and auth in the Python ecosystem

## Next steps
- [x] PostgreSQL with SQLAlchemy and Alembic migrations
- [x] Accounts with two roles: shipper and carrier
- [ ] Carriers send offers on a request; status goes open → in progress → closed
- [x] API URL from environment variables instead of hard-coded localhost
- [ ] Tests: pytest for the API, Vitest for the frontend
- [ ] docker-compose for API + database, then deploy

## Run locally
**One-time setup:**
```bash
cd frontend && npm install && cp .env.example .env.local   # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
cd ../backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt && cp .env.example .env
cd ../frontend && npm run db        # first start creates the database; stop it with Ctrl+C when it says "running"
npm run auth:migrate                # Better Auth tables (in a second terminal while the database runs)
```

**Every day, from the project root:**
```bash
npm run dev
```
It starts the database (embedded PostgreSQL on 5434, data in `.pgdata/`), applies migrations, fetches
today's fuel prices, then the API (http://127.0.0.1:8000/docs) and the web app (http://localhost:3000).
Output is prefixed `[db]`, `[api]`, `[web]`; Ctrl+C stops all three, the database last.
Without the database and the API every page fails, so start them together this way rather than `npm run dev` in `frontend/` alone.

In development, verification and password-reset emails are printed in the `[web]` output.

Tests: `cd backend && .venv/bin/python -m pytest -q`

## Auth
Better Auth (Next.js) handles email/password, Google and Facebook. FastAPI checks the short-lived JWT that Better Auth signs, using the public keys at `/api/auth/jwks`.

**Google:** [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → OAuth consent screen (External) → Credentials → Create OAuth client ID → Web application.
- Authorized JavaScript origin: `http://localhost:3000`
- Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
- Put the ID and secret in `frontend/.env.local` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) and restart `npm run dev`.

**Facebook:** [Meta for Developers](https://developers.facebook.com/apps/) → Create app → use case "Authenticate and request data from users with Facebook Login".
- Permissions: `email` and `public_profile` only (no App Review needed).
- Valid OAuth Redirect URI: `http://localhost:3000/api/auth/callback/facebook`
- App settings → Basic: Privacy Policy URL (`/privatnost`), Terms (`/uslovi`), User data deletion → instructions URL (`/brisanje-podataka`). Meta needs public URLs, so the app can go Live only after deploy; in development mode only app roles (admins, testers) can sign in.
- Put App ID and App Secret in `frontend/.env.local` (`FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`).

### Email (verification and password reset)

Without SMTP keys, mails are printed in the terminal where `npm run dev` runs. To receive them in an inbox through Gmail:

1. Turn on 2-Step Verification on the Google account: myaccount.google.com/security
2. Create an App Password: myaccount.google.com/apppasswords (any name, e.g. "LogistiX dev"). Google shows a 16-character password once.
3. In `frontend/.env.local` set `SMTP_USER=your@gmail.com` and `SMTP_PASS=` the 16 characters (no spaces).
4. Restart `npm run dev`.

Gmail sends about 500 mails a day and shows your Gmail address as the sender. Before go-live, switch to a mail service with the LogistiX domain (Resend, Brevo or similar) by changing `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`.

## Stack
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Better Auth · Python · FastAPI · SQLAlchemy · Alembic · PostgreSQL
