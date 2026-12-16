from datetime import date, timedelta

import pytest
from sqlalchemy import event, update
from sqlalchemy.exc import IntegrityError

from app.db import engine
from app.models import Offer, OfferStatus

from tests.test_carrier import PROFILE, new_user

REQUEST = {
    "category": "moving",
    "cargo": "Dvosoban stan",
    "pickup_city": "Tuzla",
    "dropoff_city": "Sarajevo",
    "pickup_lat": 44.5384,
    "pickup_lng": 18.6671,
    "dropoff_lat": 43.8563,
    "dropoff_lng": 18.4131,
    "transport_date": (date.today() + timedelta(days=5)).isoformat(),
}


def carrier(client, db) -> dict:
    headers = new_user(db)
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    client.patch("/me/carrier-profile", json=PROFILE, headers=headers)
    client.patch("/me/profile", json={"phone": "061 111 222"}, headers=headers)
    return headers


def agree(client, customer: dict, carrier: dict, offer_id: int, price_km: int):
    """The carrier proposes the price on the request's first day, the customer confirms."""
    proposal = client.post(
        f"/offers/{offer_id}/proposals", json={"price_km": price_km, "transport_date": REQUEST["transport_date"]}, headers=carrier
    ).json()
    return client.post(f"/messages/{proposal['id']}/accept", headers=customer)


def customer_with_request(client, db) -> tuple[dict, int]:
    headers = new_user(db)
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    client.patch("/me/profile", json={"phone": "062 333 444"}, headers=headers)
    return headers, client.post("/requests", json=REQUEST, headers=headers).json()["id"]


def test_offer_flow_accept(client, db):
    customer, request_id = customer_with_request(client, db)
    first, second = carrier(client, db), carrier(client, db)
    vehicle = client.post("/me/vehicles", json={"type": "van", "name": "Mercedes Sprinter", "payload_kg": 1200}, headers=first).json()

    sent = client.post(f"/requests/{request_id}/offers", json={"price_km": 250, "vehicle_id": vehicle["id"], "message": "Može ujutro"}, headers=first)
    assert sent.status_code == 201
    assert sent.json()["vehicle"]["name"] == "Mercedes Sprinter"
    assert sent.json()["contact"] is None
    other = client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=second).json()

    detail = client.get(f"/requests/{request_id}", headers=first).json()
    assert detail["status"] == "has_offers" and detail["my_offer"]["price_km"] == 250 and detail["distance_km"] is not None
    assert [r["pending_offers"] for r in client.get("/requests/mine", headers=customer).json()] == [2]
    # Cheapest first for the customer
    assert [o["price_km"] for o in client.get(f"/requests/{request_id}/offers", headers=customer).json()] == [250, 300]

    accepted = agree(client, customer, first, sent.json()["id"], 250).json()
    assert accepted["status"] == "accepted"
    assert accepted["contact"]["phone"] == "061 111 222"

    # The carrier now sees the customer's contact, the other offer is rejected, the request is agreed
    mine = client.get("/me/offers", headers=first).json()
    assert mine[0]["contact"]["phone"] == "062 333 444" and mine[0]["request"]["status"] == "agreed"
    assert client.get("/me/offers", headers=second).json()[0]["status"] == "rejected"
    assert client.post(f"/offers/{other['id']}/proposals", json={"price_km": 280, "transport_date": REQUEST["transport_date"]}, headers=customer).status_code == 409
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 200}, headers=second).status_code == 409


def test_reject_and_withdraw_update_request_status(client, db):
    customer, request_id = customer_with_request(client, db)
    first, second = carrier(client, db), carrier(client, db)
    a = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=first).json()
    b = client.post(f"/requests/{request_id}/offers", json={"price_km": 120}, headers=second).json()

    assert client.post(f"/offers/{a['id']}/reject", headers=customer).json()["status"] == "rejected"
    assert client.get(f"/requests/{request_id}", headers=customer).json()["status"] == "has_offers"
    assert client.post(f"/offers/{b['id']}/withdraw", headers=second).json()["status"] == "withdrawn"
    assert client.get(f"/requests/{request_id}", headers=customer).json()["status"] == "open"

    # One offer per request: neither a rejected nor a withdrawn one can be sent again
    for headers in (first, second):
        assert client.post(f"/requests/{request_id}/offers", json={"price_km": 90}, headers=headers).status_code == 409


def test_waiting_offer_cannot_be_sent_again(client, db):
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=driver).status_code == 201
    second = client.post(f"/requests/{request_id}/offers", json={"price_km": 90}, headers=driver)
    assert second.status_code == 409 and "Sačekaj" in second.json()["detail"]
    assert [o["price_km"] for o in client.get(f"/requests/{request_id}/offers", headers=customer).json()] == [100]


def test_only_the_right_side_can_act(client, db):
    customer, request_id = customer_with_request(client, db)
    stranger, _ = customer_with_request(client, db)
    first, second = carrier(client, db), carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=first).json()

    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=customer).status_code == 403
    proposal = {"price_km": 100, "transport_date": REQUEST["transport_date"]}
    assert client.post(f"/offers/{offer['id']}/proposals", json=proposal, headers=stranger).status_code == 404
    assert client.post(f"/offers/{offer['id']}/proposals", json=proposal, headers=second).status_code == 404
    assert client.get(f"/offers/{offer['id']}/messages", headers=second).status_code == 404
    assert client.post(f"/offers/{offer['id']}/withdraw", headers=second).status_code == 404
    assert client.get(f"/requests/{request_id}/offers", headers=stranger).status_code == 404
    someone_elses = client.post("/me/vehicles", json={"type": "van", "payload_kg": 900}, headers=second).json()
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100, "vehicle_id": someone_elses["id"]}, headers=first).status_code == 404


def test_unfinished_carrier_cannot_offer(client, db):
    _, request_id = customer_with_request(client, db)
    headers = new_user(db)
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=headers).status_code == 403


def test_nearby_shows_my_offer_status(client, db):
    _, request_id = customer_with_request(client, db)
    headers = carrier(client, db)
    client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=headers)
    found = {r["id"]: r for r in client.get("/requests/nearby", headers=headers).json()}
    assert found[request_id]["my_offer_status"] == "pending"


def test_database_allows_one_accepted_offer_per_request(client, db):
    """Last line of defence: even if two accepts slip through, the second cannot be stored."""
    customer, request_id = customer_with_request(client, db)
    a = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=carrier(client, db)).json()
    b = client.post(f"/requests/{request_id}/offers", json={"price_km": 120}, headers=carrier(client, db)).json()

    db.execute(update(Offer).where(Offer.id == a["id"]).values(status=OfferStatus.ACCEPTED))
    with pytest.raises(IntegrityError), db.begin_nested():
        db.execute(update(Offer).where(Offer.id == b["id"]).values(status=OfferStatus.ACCEPTED))


@pytest.mark.parametrize("action", ["accept", "send"])
def test_accept_and_send_lock_the_request(client, db, action):
    """Accepting and sending lock the request row, so two clicks at once run one after the other."""
    customer, request_id = customer_with_request(client, db)
    first, second = carrier(client, db), carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=first).json()
    proposal = client.post(f"/offers/{offer['id']}/proposals", json={"price_km": 100, "transport_date": REQUEST["transport_date"]}, headers=first).json()

    statements: list[str] = []
    listener = lambda conn, cursor, statement, *args: statements.append(statement)  # noqa: E731
    event.listen(engine, "before_cursor_execute", listener)
    try:
        if action == "accept":
            assert client.post(f"/messages/{proposal['id']}/accept", headers=customer).status_code == 200
        else:
            assert client.post(f"/requests/{request_id}/offers", json={"price_km": 90}, headers=second).status_code == 201
    finally:
        event.remove(engine, "before_cursor_execute", listener)

    assert any("FROM requests" in s and "FOR UPDATE" in s for s in statements)
