"""A customer changes or cancels their request; a request nobody agreed on by its last day expires."""

from datetime import date, timedelta

from app.models import TransportRequest
from tests.test_carrier import new_user
from tests.test_offers import REQUEST, agree, carrier, customer_with_request

PROPOSAL = {"price_km": 100, "transport_date": REQUEST["transport_date"]}

CHANGED = {**REQUEST, "cargo": "Trosoban stan, 2. sprat", "dropoff_city": "Mostar", "dropoff_lat": 43.3438, "dropoff_lng": 17.8078}


def test_create_rejects_a_past_date(client, db):
    headers, _ = customer_with_request(client, db)
    past = {**REQUEST, "transport_date": (date.today() - timedelta(days=1)).isoformat()}
    assert client.post("/requests", json=past, headers=headers).status_code == 422


def test_owner_edits_request_without_offers(client, db):
    customer, request_id = customer_with_request(client, db)
    edited = client.patch(f"/requests/{request_id}", json=CHANGED, headers=customer)
    assert edited.status_code == 200
    assert edited.json()["cargo"] == "Trosoban stan, 2. sprat" and edited.json()["dropoff_city"] == "Mostar"
    assert client.get(f"/requests/{request_id}", headers=customer).json()["dropoff_city"] == "Mostar"


def test_edit_is_refused_for_others_and_once_offers_came(client, db):
    customer, request_id = customer_with_request(client, db)
    stranger, _ = customer_with_request(client, db)
    assert client.patch(f"/requests/{request_id}", json=CHANGED, headers=stranger).status_code == 404

    # Carriers priced the old description, so it stays as it was
    client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=carrier(client, db))
    assert client.patch(f"/requests/{request_id}", json=CHANGED, headers=customer).status_code == 409


def test_cancel_rejects_waiting_offers_and_stops_new_ones(client, db):
    customer, request_id = customer_with_request(client, db)
    first, second = carrier(client, db), carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=first).json()

    cancelled = client.post(f"/requests/{request_id}/cancel", headers=customer)
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "cancelled"
    assert client.get("/me/offers", headers=first).json()[0]["status"] == "rejected"
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 90}, headers=second).status_code == 409
    assert client.post(f"/offers/{offer['id']}/proposals", json=PROPOSAL, headers=customer).status_code == 409
    assert client.post(f"/requests/{request_id}/cancel", headers=customer).status_code == 409
    # Gone from the carriers' lists
    assert request_id not in [r["id"] for r in client.get("/requests/nearby", headers=second).json()]


def test_cancel_is_refused_for_others_and_after_agreeing(client, db):
    customer, request_id = customer_with_request(client, db)
    assert client.post(f"/requests/{request_id}/cancel", headers=new_user(db)).status_code == 404

    headers = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=headers).json()
    agree(client, customer, headers, offer["id"], 100)
    assert client.post(f"/requests/{request_id}/cancel", headers=customer).status_code == 409


def test_request_expires_after_its_last_day(client, db):
    customer, request_id = customer_with_request(client, db)
    headers = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=headers).json()

    request = db.get(TransportRequest, request_id)
    request.transport_date = date.today() - timedelta(days=2)
    db.flush()

    assert client.get("/requests/mine", headers=customer).json()[0]["status"] == "expired"
    assert client.get("/me/offers", headers=headers).json()[0]["status"] == "rejected"
    assert client.post(f"/offers/{offer['id']}/proposals", json=PROPOSAL, headers=customer).status_code == 409


def test_request_with_a_window_stays_open_until_its_end(client, db):
    customer, request_id = customer_with_request(client, db)
    request = db.get(TransportRequest, request_id)
    request.transport_date = date.today() - timedelta(days=2)
    request.transport_date_to = date.today()
    db.flush()
    assert client.get("/requests/mine", headers=customer).json()[0]["status"] == "open"
