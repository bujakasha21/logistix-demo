"""A new public request reaches the carriers it suits, and nobody else."""

from sqlalchemy import update

from app import matching
from app.models import Profile

from tests.test_carrier_public import uid
from tests.test_notifications import bell
from tests.test_offers import REQUEST, carrier, customer_with_request


def rides(client, headers) -> list[dict]:
    return [n for n in bell(client, headers)["items"] if n["kind"] == "new_ride"]


def change(client, headers, **fields):
    assert client.patch("/me/carrier-profile", json=fields, headers=headers).status_code == 200


def test_new_request_reaches_carriers_in_the_area(client, db, outbox):
    near, far = carrier(client, db), carrier(client, db)
    change(client, far, base_lat=42.7, base_lng=18.3, radius_km=20)  # Trebinje
    _, request_id = customer_with_request(client, db)

    [ride] = rides(client, near)
    assert ride["link"] == f"/dashboard/ture/{request_id}" and "Tuzla → Sarajevo" in ride["title"]
    assert rides(client, far) == []
    mailed = [to for to, _ in outbox]
    assert f"{uid(near)}@test.ba" in mailed and f"{uid(far)}@test.ba" not in mailed


def test_cargo_kind_and_weight_must_fit(client, db):
    wrong_kind, small, big = carrier(client, db), carrier(client, db), carrier(client, db)
    change(client, wrong_kind, services=["waste"])
    client.post("/me/vehicles", json={"type": "van", "payload_kg": 3500}, headers=small)
    client.post("/me/vehicles", json={"type": "truck", "payload_kg": 7500}, headers=big)
    customer, _ = customer_with_request(client, db)
    client.post("/requests", json={**REQUEST, "weight_kg": 5000}, headers=customer)
    # The first request has no weight, so the small van hears about that one only
    assert [len(rides(client, h)) for h in (wrong_kind, small, big)] == [0, 1, 2]


def test_private_request_and_admin_are_left_out(client, db):
    chosen, other, admin = (carrier(client, db) for _ in range(3))
    db.execute(update(Profile).where(Profile.user_id == uid(admin)).values(is_admin=True))
    customer, _ = customer_with_request(client, db)
    assert rides(client, admin) == [] and len(rides(client, other)) == 1
    client.post("/requests", json={**REQUEST, "target_carrier_id": uid(chosen)}, headers=customer)
    assert len(rides(client, other)) == 1


def test_mails_can_be_turned_off_and_are_capped(client, db, outbox, monkeypatch):
    quiet = carrier(client, db)
    change(client, quiet, ride_mails=False)
    customer_with_request(client, db)
    assert len(rides(client, quiet)) == 1
    assert f"{uid(quiet)}@test.ba" not in [to for to, _ in outbox]

    monkeypatch.setattr(matching, "MAX_MAILS", 1)
    outbox.clear()
    carrier(client, db), carrier(client, db)
    customer_with_request(client, db)
    assert len(outbox) == 1


def test_weight_class_decides_not_the_exact_number():
    # Older vehicles were saved with an exact number; they count as the top of their class
    assert [matching.capacity(kg) for kg in (800, 3500, 5000, 12000, 24000, 50000)] == [3500, 3500, 7500, 12000, 40000, 50000]


def test_chilled_goods_only_for_refrigerated_vehicles(client, db):
    cold, plain = carrier(client, db), carrier(client, db)
    client.post("/me/vehicles", json={"type": "refrigerated", "payload_kg": 7500}, headers=cold)
    client.post("/me/vehicles", json={"type": "truck", "payload_kg": 12000}, headers=plain)
    customer, _ = customer_with_request(client, db)
    chilled = client.post("/requests", json={**REQUEST, "category": "chilled"}, headers=customer).json()["id"]

    # Chilled is not among the services a carrier picks: the vehicle decides
    assert [len(rides(client, h)) for h in (cold, plain)] == [2, 1]
    assert chilled in [r["id"] for r in client.get("/requests/nearby", headers=cold).json()]
    assert chilled not in [r["id"] for r in client.get("/requests/nearby", headers=plain).json()]


def test_urgent_request_comes_first_and_says_so(client, db, outbox):
    driver = carrier(client, db)
    customer, usual = customer_with_request(client, db)
    # Farther away than the usual one, but urgent
    urgent = client.post("/requests", json={**REQUEST, "pickup_city": "Zenica", "pickup_lat": 44.2034, "pickup_lng": 17.9077, "urgent": True}, headers=customer).json()

    assert urgent["urgent"] is True
    order = [r["id"] for r in client.get("/requests/nearby", headers=driver).json()]
    assert order[0] == urgent["id"] and usual in order
    assert rides(client, driver)[0]["title"].startswith("Hitno, nova tura")
    assert outbox[-1][1].startswith("Hitno")
