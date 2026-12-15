"""Too many actions in a short time get 429; what failed does not count."""

import pytest

from app import limits
from tests.test_offers import REQUEST, carrier, customer_with_request


@pytest.fixture
def small(monkeypatch):
    monkeypatch.setitem(limits.LIMITS, "offer", (2, 3600))
    monkeypatch.setitem(limits.LIMITS, "message", (3, 600))
    monkeypatch.setitem(limits.LIMITS, "request", (1, 86400))


def test_offers_are_limited_per_carrier(client, db, small):
    sender, other = carrier(client, db), carrier(client, db)
    requests = [customer_with_request(client, db)[1] for _ in range(3)]
    for request_id in requests[:2]:
        assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=sender).status_code == 201
    over = client.post(f"/requests/{requests[2]}/offers", json={"price_km": 100}, headers=sender)
    assert over.status_code == 429 and "Previše" in over.json()["detail"]
    # Another carrier has its own count
    assert client.post(f"/requests/{requests[2]}/offers", json={"price_km": 100}, headers=other).status_code == 201


def test_failed_action_does_not_count(client, db, small):
    sender = carrier(client, db)
    _, request_id = customer_with_request(client, db)
    # Rejected for a bad price: nothing is counted
    for _ in range(3):
        assert client.post(f"/requests/{request_id}/offers", json={"price_km": 0}, headers=sender).status_code == 422
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=sender).status_code == 201


def test_messages_and_requests_are_limited(client, db, small):
    customer, request_id = customer_with_request(client, db)  # uses the one request allowed today
    assert client.post("/requests", json=REQUEST, headers=customer).status_code == 429

    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=carrier(client, db)).json()
    for _ in range(3):
        assert client.post(f"/offers/{offer['id']}/messages", json={"body": "Zdravo"}, headers=customer).status_code == 201
    assert client.post(f"/offers/{offer['id']}/messages", json={"body": "Zdravo"}, headers=customer).status_code == 429
