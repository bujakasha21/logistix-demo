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
    client.post("/me/vehicles", json={"type": "van", "payload_kg": 800}, headers=small)
    client.post("/me/vehicles", json={"type": "truck", "payload_kg": 5000}, headers=big)
    customer, _ = customer_with_request(client, db)
    client.post("/requests", json={**REQUEST, "weight_kg": 2000}, headers=customer)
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
