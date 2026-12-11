from datetime import date, timedelta
import uuid

from sqlalchemy import text

from tests.conftest import make_token

PROFILE = {
    "type": "company",
    "display_name": "Prevoz Tuzla d.o.o.",
    "base_city": "Tuzla",
    "base_lat": 44.5384,
    "base_lng": 18.6671,
    "radius_km": 80,
    "services": ["moving", "furniture"],
    "setup_step": 4,
}


def new_user(db) -> dict:
    uid = f"test-{uuid.uuid4().hex[:8]}"
    db.execute(
        text(
            'INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") '
            "VALUES (:id, 'Drugi', :email, true, now(), now())"
        ),
        {"id": uid, "email": f"{uid}@test.ba"},
    )
    return {"Authorization": f"Bearer {make_token(uid)}"}


def test_customer_has_no_carrier_profile(client, headers):
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    assert client.get("/me/carrier-profile", headers=headers).status_code == 403
    assert client.get("/me/vehicles", headers=headers).status_code == 403


def test_carrier_updates_profile(client, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    assert client.patch("/me/carrier-profile", json=PROFILE, headers=headers).status_code == 200
    data = client.get("/me/carrier-profile", headers=headers).json()
    assert data["base_city"] == "Tuzla"
    assert data["radius_km"] == 80
    assert data["services"] == ["moving", "furniture"]


def test_radius_out_of_range(client, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    assert client.patch("/me/carrier-profile", json={"radius_km": 5}, headers=headers).status_code == 422


def test_vehicles_add_list_delete(client, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    created = client.post("/me/vehicles", json={"type": "truck", "payload_kg": 3500, "has_lift": True}, headers=headers)
    assert created.status_code == 201
    assert [v["type"] for v in client.get("/me/vehicles", headers=headers).json()] == ["truck"]
    assert client.delete(f"/me/vehicles/{created.json()['id']}", headers=headers).status_code == 204
    assert client.get("/me/vehicles", headers=headers).json() == []


def test_cannot_delete_someone_elses_vehicle(client, db, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    vehicle = client.post("/me/vehicles", json={"type": "van", "payload_kg": 1200}, headers=headers).json()

    other = new_user(db)
    client.post("/me/role", json={"role": "carrier"}, headers=other)
    assert client.delete(f"/me/vehicles/{vehicle['id']}", headers=other).status_code == 404
    assert len(client.get("/me/vehicles", headers=headers).json()) == 1


def test_finished_carriers_are_listed(client, db, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    client.patch("/me/carrier-profile", json=PROFILE, headers=headers)
    client.post("/me/vehicles", json={"type": "truck", "payload_kg": 3500}, headers=headers)

    viewer = new_user(db)
    client.post("/me/role", json={"role": "customer"}, headers=viewer)
    cards = client.get("/carriers", headers=viewer).json()
    mine = next(c for c in cards if c["display_name"] == "Prevoz Tuzla d.o.o.")
    assert mine["vehicles"] == ["truck"]
    assert mine["max_payload_kg"] == 3500
    assert "phone" not in mine


def test_change_role_keeps_carrier_data(client, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    client.patch("/me/carrier-profile", json={"base_city": "Mostar"}, headers=headers)
    assert client.put("/me/role", json={"role": "customer"}, headers=headers).json()["role"] == "customer"
    client.put("/me/role", json={"role": "carrier"}, headers=headers)
    assert client.get("/me/carrier-profile", headers=headers).json()["base_city"] == "Mostar"


def test_request_date_range(client, headers):
    client.post("/me/role", json={"role": "customer"}, headers=headers)
    body = {
        "category": "moving",
        "cargo": "Garsonjera",
        "pickup_city": "Tuzla",
        "dropoff_city": "Sarajevo",
        "transport_date": "2030-05-10",
        "transport_date_to": "2030-05-08",
    }
    assert client.post("/requests", json=body, headers=headers).status_code == 422
    body["transport_date_to"] = "2030-05-14"
    created = client.post("/requests", json=body, headers=headers)
    assert created.status_code == 201
    assert created.json()["transport_date_to"] == "2030-05-14"
    assert any(r["id"] == created.json()["id"] for r in client.get("/requests/open", headers=headers).json())


def test_vehicle_name_image_and_edit(client, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    created = client.post(
        "/me/vehicles",
        json={"type": "van", "name": "Mercedes Sprinter", "image": "/api/vehicle-photos/a.jpg", "payload_kg": 1200},
        headers=headers,
    ).json()
    assert created["name"] == "Mercedes Sprinter"
    updated = client.put(f"/me/vehicles/{created['id']}", json={"type": "van", "name": "Sprinter 316", "payload_kg": 1400}, headers=headers)
    assert updated.status_code == 200
    assert updated.json()["name"] == "Sprinter 316"
    assert updated.json()["image"] is None


def test_cannot_edit_someone_elses_vehicle(client, db, headers):
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    vehicle = client.post("/me/vehicles", json={"type": "van", "payload_kg": 1000}, headers=headers).json()
    other = new_user(db)
    client.post("/me/role", json={"role": "carrier"}, headers=other)
    assert client.put(f"/me/vehicles/{vehicle['id']}", json={"type": "van", "payload_kg": 1}, headers=other).status_code == 404


def test_nearby_requests_use_radius(client, db, headers):
    # A customer posts Istočno Sarajevo -> Mostar and a request without coordinates
    customer = new_user(db)
    client.post("/me/role", json={"role": "customer"}, headers=customer)
    base = {"category": "moving", "cargo": "Stan", "transport_date": str(date.today() + timedelta(days=3))}
    near = client.post(
        "/requests",
        json={**base, "pickup_city": "Istočno Sarajevo", "dropoff_city": "Mostar",
              "pickup_lat": 43.8024, "pickup_lng": 18.4288, "dropoff_lat": 43.3438, "dropoff_lng": 17.8078},
        headers=customer,
    ).json()
    unknown = client.post("/requests", json={**base, "pickup_city": "Negdje", "dropoff_city": "Tamo"}, headers=customer).json()

    # Carrier from Bijeljina, about 123 km from Istočno Sarajevo
    client.post("/me/role", json={"role": "carrier"}, headers=headers)
    client.patch("/me/carrier-profile", json={"base_city": "Bijeljina", "base_lat": 44.757, "base_lng": 19.215, "radius_km": 180}, headers=headers)
    # The dev database may hold other requests too; only look at ours
    found = {r["id"]: r for r in client.get("/requests/nearby", headers=headers).json()}
    assert near["id"] in found and unknown["id"] not in found
    assert 115 <= found[near["id"]]["distance_km"] <= 130

    client.patch("/me/carrier-profile", json={"radius_km": 100}, headers=headers)
    assert near["id"] not in {r["id"] for r in client.get("/requests/nearby", headers=headers).json()}
