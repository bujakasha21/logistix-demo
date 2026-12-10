# LogistiX (learning project, work in progress)

A freight request board for Bosnia and Herzegovina: people who need to ship something post a request (from, to, cargo, date), and carriers browse open requests. I'm building it to learn Python and FastAPI next to the Next.js I use every day. The UI and field names are in Serbian, for the local market.

> **Status:** early prototype. Data lives in memory. No database, auth or deployment yet.

## What I'm learning
- Designing a REST API in FastAPI and modelling data with Pydantic
- Running a separate Python backend behind a Next.js frontend
- Next: persistence, migrations and auth in the Python ecosystem

## Next steps
- [ ] PostgreSQL with SQLAlchemy and Alembic migrations
- [ ] Accounts with two roles: shipper and carrier
- [ ] Carriers send offers on a request; status goes open → in progress → closed
- [x] API URL from environment variables instead of hard-coded localhost
- [ ] Tests: pytest for the API, Vitest for the frontend
- [ ] docker-compose for API + database, then deploy

## Run locally
Backend (Python 3.12+):
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API: http://127.0.0.1:8000 (interactive docs at `/docs`). Allowed frontend origins come from the `ALLOWED_ORIGINS` environment variable (comma-separated, default `http://localhost:3000`).

Frontend:
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
Open http://localhost:3000/requests

## Stack
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Python · FastAPI · Pydantic
