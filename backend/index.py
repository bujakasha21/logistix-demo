"""Entry point for Vercel: it looks for an `app` in index.py and serves it as one Python function.
Locally the API still runs with `uvicorn app.main:app` (npm run dev)."""

from app.main import app

__all__ = ["app"]
