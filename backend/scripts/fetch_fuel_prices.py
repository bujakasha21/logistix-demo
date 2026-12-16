"""Fetch today's fuel prices by hand (on Vercel a daily cron does it, see app/routers/cron.py):

    python -m scripts.fetch_fuel_prices

With --if-stale it does nothing when prices were already fetched today (used by `npm run dev`).
"""

import sys

import httpx

from app.db import SessionLocal
from app.fuel import fetched_today, refresh


def main() -> None:
    with SessionLocal() as db:
        if "--if-stale" in sys.argv and fetched_today(db):
            print("Cijene goriva su već preuzete danas.")
            return
        day, prices = refresh(db)
    print(f"{day:%d.%m.%Y}: " + ", ".join(f"{fuel} {price} KM" for fuel, price in prices.items()))


if __name__ == "__main__":
    try:
        main()
    except (httpx.HTTPError, ValueError) as error:
        sys.exit(f"Cijene goriva nisu preuzete: {error}")
