"""Deleting an account: what is personal goes, what the other side relies on stays without a name."""

from datetime import date, timedelta

from sqlalchemy import select, update

from app.models import Message, Offer, Profile, Review, TransportRequest
from app.users import DELETED_ID
from tests.test_carrier_public import uid
from tests.test_offers import REQUEST, agree, carrier, customer_with_request


def offer_on(client, headers, request_id, price=200) -> int:
    return client.post(f"/requests/{request_id}/offers", json={"price_km": price, "message": "Zovi 061"}, headers=headers).json()["id"]


def finished_job(client, db):
    """An agreed job whose day was yesterday, rated by both sides."""
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer_id = offer_on(client, driver, request_id)
    client.post(f"/offers/{offer_id}/messages", json={"body": "Moj broj je 062"}, headers=customer)
    client.post(f"/offers/{offer_id}/messages", json={"body": "Vidimo se"}, headers=driver)
    agree(client, customer, driver, offer_id, 200)
    db.execute(update(Offer).where(Offer.id == offer_id).values(agreed_date=date.today() - timedelta(days=1)))
    db.expire_all()
    for side in (customer, driver):
        assert client.post(f"/offers/{offer_id}/review", json={"happened": True, "rating": 5, "comment": "Sve super"}, headers=side).status_code == 201
    return customer, driver, request_id, offer_id


def test_open_things_are_closed(client, db):
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer_on(client, driver, request_id)
    assert client.delete("/me", headers=customer).status_code == 200
    assert db.get(Profile, uid(customer)) is None and db.get(TransportRequest, request_id) is None
    assert client.get("/me/notifications", headers=driver).json()["items"][0]["title"] == "Zahtjev je otkazan"
    assert client.get("/me/conversations", headers=driver).json() == []
    # Trying again (the sign-in part failed the first time) is fine
    assert client.delete("/me", headers=customer).status_code == 200


def test_deleted_carriers_offer_disappears_from_the_request(client, db):
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer_on(client, driver, request_id)
    client.delete("/me", headers=driver)
    mine = client.get("/requests/mine", headers=customer).json()[0]
    assert mine["status"] == "open" and mine["pending_offers"] == 0


def test_private_request_does_not_turn_public(client, db):
    driver, stranger = carrier(client, db), carrier(client, db)
    customer, _ = customer_with_request(client, db)
    request_id = client.post("/requests", json=REQUEST | {"target_carrier_id": uid(driver)}, headers=customer).json()["id"]
    client.delete("/me", headers=driver)
    assert db.get(TransportRequest, request_id).status == "cancelled"
    assert client.get(f"/requests/{request_id}", headers=stranger).status_code == 404
    assert client.get("/me/notifications", headers=customer).json()["items"][0]["title"] == "Prevoznik više nije na LogistiX-u"


def test_agreed_job_must_pass_first(client, db):
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    agree(client, customer, driver, offer_on(client, driver, request_id), 200)
    for side in (customer, driver):
        assert client.get("/me/deletion", headers=side).json()["waiting_until"] == REQUEST["transport_date"]
        assert client.delete("/me", headers=side).status_code == 409
        assert db.get(Profile, uid(side)) is not None


def test_customer_leaves_the_carrier_keeps_the_job(client, db):
    customer, driver, request_id, offer_id = finished_job(client, db)
    client.patch("/me/profile", json={"phone": "062 999"}, headers=customer)
    assert client.delete("/me", headers=customer).status_code == 200

    request = db.get(TransportRequest, request_id)
    assert request.customer_id == DELETED_ID and REQUEST["cargo"] not in request.cargo and request.photos == []
    stats = client.get("/me/carrier-stats", headers=driver).json()
    assert stats["jobs_done"] == 1 and stats["earned_km"] == 200
    profile = client.get(f"/carriers/{uid(driver)}", headers=driver).json()
    assert profile["rating"] == 5 and profile["reviews"][0]["author_name"] == "Obrisan korisnik" and profile["reviews"][0]["comment"] is None

    thread = client.get(f"/offers/{offer_id}/messages", headers=driver).json()
    bodies = [m["body"] for m in thread["messages"]]
    assert "Moj broj je 062" not in bodies and "Vidimo se" in bodies and "Korisnik je obrisao nalog." in bodies
    assert thread["other_name"] == "Obrisan korisnik" and thread["offer"]["contact"] is None and not thread["can_write"]
    assert client.post(f"/offers/{offer_id}/messages", json={"body": "Halo?"}, headers=driver).status_code == 409
    assert client.get("/me/reviews", headers=driver).status_code == 200


def test_carrier_leaves_then_the_customer_too(client, db):
    customer, driver, request_id, offer_id = finished_job(client, db)
    client.delete("/me", headers=driver)
    offer = client.get("/me/conversations", headers=customer).json()[0]["offer"]
    assert offer["carrier"]["display_name"] == "Obrisan prevoznik" and offer["message"] is None and offer["status"] == "accepted"
    assert client.get("/carriers/" + DELETED_ID, headers=customer).status_code == 404

    client.delete("/me", headers=customer)
    assert db.get(TransportRequest, request_id) is None and db.get(Offer, offer_id) is None
    assert db.scalars(select(Review).where(Review.offer_id == offer_id)).all() == []
    assert db.scalars(select(Message).where(Message.offer_id == offer_id)).all() == []


def test_nobody_is_asked_to_rate_a_deleted_user(client, db):
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer_id = offer_on(client, driver, request_id)
    agree(client, customer, driver, offer_id, 200)
    db.execute(update(Offer).where(Offer.id == offer_id).values(agreed_date=date.today() - timedelta(days=1)))
    db.expire_all()
    assert len(client.get("/me/reviews/due", headers=driver).json()) == 1
    client.delete("/me", headers=customer)
    assert client.get("/me/reviews/due", headers=driver).json() == []


def test_images_are_reported(client, db):
    customer, request_id = customer_with_request(client, db)
    db.get(TransportRequest, request_id).photos = ["/api/request-photos/a.jpg"]
    db.flush()
    assert client.delete("/me", headers=customer).json() == {"vehicles": [], "requests": ["/api/request-photos/a.jpg"], "reports": []}


def test_admin_cannot_be_deleted(client, db, monkeypatch):
    customer, _ = customer_with_request(client, db)
    monkeypatch.setattr("app.deletion.is_admin", lambda *_: True)
    assert client.delete("/me", headers=customer).status_code == 409
