"""Empty drives: what lies on the way is found, and new requests there reach the carrier from any distance."""

from datetime import date, timedelta

from tests.test_carrier_public import uid
from tests.test_matching import change, rides
from tests.test_offers import REQUEST, carrier, customer_with_request

DAY = date.fromisoformat(REQUEST["transport_date"])
# Brčko to Sarajevo: REQUEST (Tuzla to Sarajevo) is right on it
TRIP = {
    "from_city": "Brčko", "from_lat": 44.8771, "from_lng": 18.8095,
    "to_city": "Sarajevo", "to_lat": 43.8563, "to_lng": 18.4131,
    "date_from": DAY.isoformat(),
}
BACK = {
    **TRIP,
    **{f"from_{k}": TRIP[f"to_{k}"] for k in ("city", "lat", "lng")},
    **{f"to_{k}": TRIP[f"from_{k}"] for k in ("city", "lat", "lng")},
}


def far_carrier(client, db) -> dict:
    headers = carrier(client, db)
    change(client, headers, base_lat=42.7, base_lng=18.3, radius_km=20)  # Trebinje
    return headers


def add(client, headers, trip=TRIP, **fields):
    return client.post("/me/trips", json={**trip, **fields}, headers=headers)


def found(client, headers) -> list[list[int]]:
    return [[r["id"] for r in trip["rides"]] for trip in client.get("/me/trips", headers=headers).json()]


def test_only_requests_on_the_way_and_on_those_days(client, db):
    headers = far_carrier(client, db)
    _, request_id = customer_with_request(client, db)
    other_day = (DAY + timedelta(days=3)).isoformat()
    assert add(client, headers).status_code == 201
    assert add(client, headers, BACK).status_code == 201
    assert add(client, headers, date_from=other_day).status_code == 201
    on_way, back, later = found(client, headers)
    assert request_id in on_way and request_id not in back and request_id not in later


def test_new_request_on_the_way_reaches_a_far_carrier(client, db, outbox):
    driving, resting = far_carrier(client, db), far_carrier(client, db)
    add(client, driving)
    customer_with_request(client, db)
    [ride] = rides(client, driving)
    assert "na tvom putu" in ride["title"] and "Brčko → Sarajevo" in ride["body"]
    assert f"{uid(driving)}@test.ba" in [to for to, _ in outbox]
    assert rides(client, resting) == []


def test_cargo_kind_must_fit(client, db):
    headers = far_carrier(client, db)
    change(client, headers, services=["waste"])
    add(client, headers)
    _, request_id = customer_with_request(client, db)
    assert request_id not in found(client, headers)[0] and rides(client, headers) == []


def test_bad_trips_limit_and_owner(client, db):
    headers = carrier(client, db)
    assert add(client, headers, date_from="2020-01-01").status_code == 422
    assert add(client, headers, to_lat=TRIP["from_lat"], to_lng=TRIP["from_lng"]).status_code == 422
    ids = [add(client, headers).json()["id"] for _ in range(5)]
    assert add(client, headers).status_code == 409
    assert client.delete(f"/me/trips/{ids[0]}", headers=carrier(client, db)).status_code == 404
    assert client.delete(f"/me/trips/{ids[0]}", headers=headers).status_code == 204
    assert len(found(client, headers)) == 4
    customer, _ = customer_with_request(client, db)
    assert add(client, customer).status_code == 403
