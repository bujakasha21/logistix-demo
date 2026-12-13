"""Copy today's average fuel prices in BiH from nafta.hr into fuel_prices.

Prices in BiH are not regulated and there is no official API; nafta.hr publishes
national averages with the date they were updated. Run once a day (cron):

    python -m scripts.fetch_fuel_prices

Running it again on the same day overwrites that day's values.
With --if-stale it does nothing when prices were already fetched today (used by `npm run dev`).
"""

import re
import sys
from datetime import date, datetime, timezone
from decimal import Decimal

import httpx
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert

from app.db import SessionLocal
from app.models import FuelPrice

SOURCE = "https://nafta.hr/cijene-goriva-bih/"
FUELS = {"Dizel D5": "diesel", "Benzin Premium 95": "petrol95", "Benzin Super 98": "petrol98", "Autoplin": "lpg"}


def parse(html: str) -> tuple[date, dict[str, Decimal]]:
    found = re.search(r"Datum ažuriranja\s*<strong>(\d{1,2})\.(\d{1,2})\.(\d{4})", html)
    table = re.search(r'<table id="tablepress-58".*?</table>', html, re.S)
    if not found or not table:
        raise ValueError("Stranica izvora je promijenjena: nema datuma ili tabele s cijenama.")
    day = date(int(found[3]), int(found[2]), int(found[1]))
    prices = {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", table[0], re.S):
        cells = [re.sub(r"<[^>]+>", "", cell).strip() for cell in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S)]
        if len(cells) >= 2 and cells[0] in FUELS:
            price = re.match(r"(\d+),(\d+)\s*KM", cells[1])
            if price:
                prices[FUELS[cells[0]]] = Decimal(f"{price[1]}.{price[2]}")
    if "diesel" not in prices:
        raise ValueError("Na stranici izvora nema cijene dizela.")
    return day, prices


def fetched_today() -> bool:
    with SessionLocal() as db:
        last = db.scalar(select(func.max(FuelPrice.fetched_at)))
    return last is not None and last.astimezone(timezone.utc).date() == datetime.now(timezone.utc).date()


def main() -> None:
    if "--if-stale" in sys.argv and fetched_today():
        print("Cijene goriva su već preuzete danas.")
        return
    response = httpx.get(SOURCE, headers={"User-Agent": "Mozilla/5.0 (compatible; LogistiX price check)"}, timeout=20, follow_redirects=True)
    response.raise_for_status()
    day, prices = parse(response.text)
    with SessionLocal() as db:
        for fuel, price in prices.items():
            statement = insert(FuelPrice).values(day=day, fuel=fuel, price_km=price, source_url=SOURCE)
            db.execute(
                statement.on_conflict_do_update(index_elements=["day", "fuel"], set_={"price_km": price, "fetched_at": func.now()})
            )
        db.commit()
    print(f"{day:%d.%m.%Y}: " + ", ".join(f"{fuel} {price} KM" for fuel, price in prices.items()))


if __name__ == "__main__":
    try:
        main()
    except (httpx.HTTPError, ValueError) as error:
        sys.exit(f"Cijene goriva nisu preuzete: {error}")
