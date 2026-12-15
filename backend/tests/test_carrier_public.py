"""A carrier's public profile, and a private request sent from it: only that carrier sees it and offers on it."""

import jwt

from tests.test_carrier import new_user
from tests.test_offers import REQUEST, carrier, customer_with_request
from tests.test_reviews import GOOD, agreed_job


def uid(headers: dict) -> str:
    token = headers["Authorization"].removeprefix("Bearer ")
    return jwt.decode(token, options={"verify_signature": False})["sub"]


def private_request(client, db) -> tuple[dict, dict, dict, int]:
    """A customer, the carrier the request is for, another carrier in the same area, and the request."""
    customer, _ = customer_with_request(client, db)
    chosen, other = carrier(client, db), carrier(client, db)
    created = client.post("/requests", json={**REQUEST, "target_carrier_id": uid(chosen)}, headers=customer)
    assert created.status_code == 201, created.text
    return customer, chosen, other, created.json()["id"]


def test_private_request_is_only_for_the_chosen_carrier(client, db):
    customer, chosen, other, request_id = private_request(client, db)

    # The chosen carrier finds it in their area and can offer
    assert request_id in [r["id"] for r in client.get("/requests/nearby", headers=chosen).json()]
    assert client.get(f"/requests/{request_id}", headers=chosen).json()["target_carrier_id"] == uid(chosen)
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 150}, headers=chosen).status_code == 201

    # Anyone else: not in any list, not by id, no offer
    assert request_id not in [r["id"] for r in client.get("/requests/nearby", headers=other).json()]
    assert request_id not in [r["id"] for r in client.get("/requests/open", headers=other).json()]
    assert client.get(f"/requests/{request_id}", headers=other).status_code == 404
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=other).status_code == 404

    # The owner still sees it as theirs
    mine = client.get("/requests/mine", headers=customer).json()
    assert [r["target_carrier_id"] for r in mine if r["id"] == request_id] == [uid(chosen)]


def test_private_request_needs_a_finished_carrier(client, db):
    customer, _ = customer_with_request(client, db)
    unfinished = new_user(db)
    client.post("/me/role", json={"role": "carrier"}, headers=unfinished)
    for target in (uid(unfinished), uid(customer), "nobody"):
        assert client.post("/requests", json={**REQUEST, "target_carrier_id": target}, headers=customer).status_code == 404, target


def test_edit_keeps_the_request_private(client, db):
    customer, chosen, other, request_id = private_request(client, db)
    edited = client.patch(f"/requests/{request_id}", json={**REQUEST, "cargo": "Trosoban stan", "target_carrier_id": None}, headers=customer)
    assert edited.status_code == 200 and edited.json()["target_carrier_id"] == uid(chosen)
    assert client.get(f"/requests/{request_id}", headers=other).status_code == 404


def test_public_profile(client, db):
    customer, headers, _, offer_id = agreed_job(client, db, days_ago=20)
    client.post("/me/vehicles", json={"type": "van", "name": "Mercedes Sprinter", "payload_kg": 1200}, headers=headers)
    client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer)

    profile = client.get(f"/carriers/{uid(headers)}", headers=new_user(db))
    assert profile.status_code == 200
    body = profile.json()
    assert body["display_name"] == "Prevoz Tuzla d.o.o." and body["base_city"] == "Tuzla"
    assert [v["name"] for v in body["vehicles"]] == ["Mercedes Sprinter"]
    assert body["completed_jobs"] == 1 and body["rating"] == 5 and body["rating_count"] == 1
    assert [r["comment"] for r in body["reviews"]] == ["Tačan i pažljiv."]
    assert body["member_since"]
    # Contact only comes with an agreed job
    assert "phone" not in body


def test_profile_of_a_customer_or_unfinished_carrier_does_not_exist(client, db):
    customer, _ = customer_with_request(client, db)
    unfinished = new_user(db)
    client.post("/me/role", json={"role": "carrier"}, headers=unfinished)
    for headers in (customer, unfinished):
        assert client.get(f"/carriers/{uid(headers)}", headers=customer).status_code == 404
