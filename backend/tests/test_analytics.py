from datetime import date, timedelta
from decimal import Decimal

from app.models import TransportRequest
from scripts.fetch_fuel_prices import parse
from tests.test_offers import REQUEST, carrier, customer_with_request

PAGE = """<p>Datum ažuriranja <strong>11.12.2026</strong></p><table id="tablepress-58"><thead><tr><th>GORIVO</th><th>CIJENA</th></tr></thead>
<tbody><tr><td>Dizel D5</td><td>3,47 KM / 1,78 EUR</td></tr><tr><td>Benzin Premium 95</td><td>2,84 KM / 1,45 EUR</td></tr>
<tr><td>Nešto novo</td><td>9,99 KM</td></tr></tbody></table>"""


def test_parse_fuel_page():
    day, prices = parse(PAGE)
    assert day == date(2026, 12, 11)
    assert prices == {"diesel": Decimal("3.47"), "petrol95": Decimal("2.84")}


def test_carrier_stats_count_done_and_upcoming(client, db):
    customer, request_id = customer_with_request(client, db)
    headers = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=headers).json()
    client.post(f"/offers/{offer['id']}/accept", headers=customer)

    stats = client.get("/me/carrier-stats", headers=headers).json()
    assert stats["offers_sent"] == 1 and stats["jobs_upcoming"] == 1 and stats["upcoming_km"] == 300
    assert stats["jobs_done"] == 0 and stats["acceptance_rate"] == 100 and len(stats["months"]) == 6

    # Once the day has passed the job counts as done and earned
    request = db.get(TransportRequest, request_id)
    request.transport_date = date.today() - timedelta(days=3)
    db.flush()
    stats = client.get("/me/carrier-stats", headers=headers).json()
    assert stats["jobs_done"] == 1 and stats["earned_km"] == 300
    assert stats["months"][-1]["earned_km"] == 300 or stats["months"][-2]["earned_km"] == 300


def test_return_trips_start_near_dropoff_and_end_near_base(client, db):
    # Carrier based in Tuzla; tour Tuzla -> Sarajevo; a request Sarajevo -> Tuzla is the way back
    customer, request_id = customer_with_request(client, db)
    back = client.post(
        "/requests",
        json={**REQUEST, "pickup_city": "Ilidža", "pickup_lat": 43.8297, "pickup_lng": 18.3106, "dropoff_city": "Tuzla", "dropoff_lat": 44.5384, "dropoff_lng": 18.6671},
        headers=customer,
    ).json()
    far = client.post(
        "/requests",
        json={**REQUEST, "pickup_city": "Mostar", "pickup_lat": 43.3438, "pickup_lng": 17.8078},
        headers=customer,
    ).json()
    headers = carrier(client, db)
    found = [r["id"] for r in client.get(f"/requests/{request_id}/return-trips", headers=headers).json()]
    assert back["id"] in found and far["id"] not in found


def test_detail_warns_about_clashing_job(client, db):
    customer, first = customer_with_request(client, db)
    second = client.post("/requests", json=REQUEST, headers=customer).json()["id"]
    headers = carrier(client, db)
    offer = client.post(f"/requests/{first}/offers", json={"price_km": 100}, headers=headers).json()
    client.post(f"/offers/{offer['id']}/accept", headers=customer)
    assert client.get(f"/requests/{second}", headers=headers).json()["clashing_jobs"] == 1
