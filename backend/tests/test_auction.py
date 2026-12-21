from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update

from app.models import Notification, TransportRequest

from tests.test_carrier import new_user
from tests.test_offers import REQUEST, carrier


def auction(client, db, **extra) -> tuple[dict, int]:
    headers = new_user(db)
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    body = {**REQUEST, "auction_hours": 48, **extra}
    return headers, client.post("/requests", json=body, headers=headers).json()["id"]


def test_auction_ends_after_the_chosen_hours(client, db):
    _, request_id = auction(client, db)
    ends = db.get(TransportRequest, request_id).auction_ends_at
    assert timedelta(hours=47, minutes=59) < ends - datetime.now(UTC) <= timedelta(hours=48)


def test_carriers_see_the_lowest_price_without_the_name(client, db):
    _, request_id = auction(client, db)
    first, second, third = carrier(client, db), carrier(client, db), carrier(client, db)
    client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=first)
    client.post(f"/requests/{request_id}/offers", json={"price_km": 260}, headers=second)
    seen = client.get(f"/requests/{request_id}", headers=third).json()
    assert seen["lowest_price_km"] == 260


def test_ordinary_requests_keep_prices_hidden(client, db):
    headers = new_user(db)
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    request_id = client.post("/requests", json=REQUEST, headers=headers).json()["id"]
    first, second = carrier(client, db), carrier(client, db)
    client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=first)
    assert client.get(f"/requests/{request_id}", headers=second).json()["lowest_price_km"] is None


def test_offer_must_be_below_the_starting_price(client, db):
    _, request_id = auction(client, db, budget_km=400)
    response = client.post(f"/requests/{request_id}/offers", json={"price_km": 400}, headers=carrier(client, db))
    assert response.status_code == 422
    assert "400 KM" in response.json()["detail"]


def test_carrier_lowers_their_price_and_the_previous_lowest_hears_it(client, db):
    _, request_id = auction(client, db)
    first, second = carrier(client, db), carrier(client, db)
    client.post(f"/requests/{request_id}/offers", json={"price_km": 250}, headers=first)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 280}, headers=second).json()

    assert client.post(f"/offers/{offer['id']}/lower", json={"price_km": 290}, headers=second).status_code == 422
    lowered = client.post(f"/offers/{offer['id']}/lower", json={"price_km": 240}, headers=second)
    assert lowered.status_code == 200 and lowered.json()["price_km"] == 240

    first_id = client.get("/me/profile", headers=first).json()["user_id"]
    kinds = db.scalars(select(Notification.title).where(Notification.user_id == first_id, Notification.kind == "outbid")).all()
    assert kinds == ["Neko je ponudio manje: 240 KM"]


def test_nothing_changes_after_the_auction_ends(client, db):
    _, request_id = auction(client, db)
    first, second = carrier(client, db), carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=first).json()
    db.execute(update(TransportRequest).where(TransportRequest.id == request_id).values(auction_ends_at=datetime.now(UTC) - timedelta(minutes=1)))

    late = client.post(f"/requests/{request_id}/offers", json={"price_km": 200}, headers=second)
    assert late.status_code == 409 and late.json()["detail"] == "Licitacija je završena."
    assert client.post(f"/offers/{offer['id']}/lower", json={"price_km": 250}, headers=first).status_code == 409


def test_price_changes_only_in_an_auction(client, db):
    headers = new_user(db)
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    request_id = client.post("/requests", json=REQUEST, headers=headers).json()["id"]
    first = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=first).json()
    assert client.post(f"/offers/{offer['id']}/lower", json={"price_km": 250}, headers=first).status_code == 409
