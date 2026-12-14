"""Optional details that help carriers price a request: size, floors and lift, weight, budget, photos."""

from tests.test_offers import REQUEST, carrier, customer_with_request

DETAILS = {
    **REQUEST,
    "size": "two_bedroom",
    "weight_kg": 900,
    "budget_km": 300,
    "pickup_floor": 3,
    "pickup_elevator": False,
    "dropoff_floor": 0,
    "dropoff_elevator": None,
    "needs_help": True,
    "photos": ["/api/request-photos/a-1a2b3c.jpg", "/api/request-photos/a-4d5e6f.webp"],
}


def test_details_are_stored_and_shown_to_carriers(client, db):
    customer, _ = customer_with_request(client, db)
    created = client.post("/requests", json=DETAILS, headers=customer)
    assert created.status_code == 201

    detail = client.get(f"/requests/{created.json()['id']}", headers=carrier(client, db)).json()
    for field in ("size", "weight_kg", "budget_km", "pickup_floor", "pickup_elevator", "dropoff_floor", "needs_help", "photos"):
        assert detail[field] == DETAILS[field], field


def test_details_are_optional(client, db):
    customer, request_id = customer_with_request(client, db)
    detail = client.get(f"/requests/{request_id}", headers=customer).json()
    assert detail["size"] is None and detail["photos"] == [] and detail["needs_help"] is False


def test_edit_replaces_details(client, db):
    customer, request_id = customer_with_request(client, db)
    client.patch(f"/requests/{request_id}", json=DETAILS, headers=customer)
    client.patch(f"/requests/{request_id}", json={**DETAILS, "photos": [], "budget_km": None}, headers=customer)
    detail = client.get(f"/requests/{request_id}", headers=customer).json()
    assert detail["photos"] == [] and detail["budget_km"] is None and detail["size"] == "two_bedroom"


def test_invalid_details_are_refused(client, db):
    customer, _ = customer_with_request(client, db)
    bad = [
        {"size": "castle"},
        {"pickup_floor": 31},
        {"weight_kg": 0},
        {"budget_km": -5},
        # Only our own uploads, at most five
        {"photos": ["https://example.com/x.jpg"]},
        {"photos": ["/api/request-photos/../secret.jpg"]},
        {"photos": [f"/api/request-photos/a-{i}.jpg" for i in range(6)]},
    ]
    for change in bad:
        assert client.post("/requests", json={**DETAILS, **change}, headers=customer).status_code == 422, change
