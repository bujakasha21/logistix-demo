"""Conversation between customer and carrier on an offer, and the agreement both sides confirm."""

from datetime import date, timedelta

from tests.test_carrier import PROFILE
from tests.test_offers import REQUEST, agree, carrier, customer_with_request

DAY = REQUEST["transport_date"]


def offer_between(client, db, price_km: int = 250) -> tuple[dict, dict, int, int]:
    customer, request_id = customer_with_request(client, db)
    headers = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": price_km, "message": "Može ujutro"}, headers=headers).json()
    return customer, headers, request_id, offer["id"]


def test_both_sides_write_and_read(client, db):
    customer, headers, _, offer_id = offer_between(client, db)

    assert client.post(f"/offers/{offer_id}/messages", json={"body": "Ima li lift?"}, headers=headers).status_code == 201
    assert client.post(f"/offers/{offer_id}/messages", json={"body": "Nema, 3. sprat."}, headers=customer).status_code == 201

    thread = client.get(f"/offers/{offer_id}/messages", headers=customer).json()
    texts = [(m["kind"], m["body"], m["mine"]) for m in thread["messages"]]
    # The offer itself opens the conversation, with the carrier's note
    assert texts[0][0] == "system" and "250 KM" in texts[0][1]
    assert texts[1] == ("text", "Može ujutro", False)
    assert texts[-2:] == [("text", "Ima li lift?", False), ("text", "Nema, 3. sprat.", True)]
    assert thread["can_write"] and thread["can_propose"]
    assert thread["date_from"] == DAY and thread["date_to"] == DAY


def test_unread_counts_messages_from_the_other_side(client, db):
    customer, headers, _, offer_id = offer_between(client, db)
    client.post(f"/offers/{offer_id}/messages", json={"body": "Ima li lift?"}, headers=headers)

    # The offer line, the carrier's note and the question are new to the customer
    assert client.get("/me/unread", headers=customer).json()["count"] == 3
    assert client.get("/me/unread", headers=headers).json()["count"] == 0
    [conversation] = client.get("/me/conversations", headers=customer).json()
    assert conversation["unread"] == 3 and conversation["last_message"]["body"] == "Ima li lift?"

    client.get(f"/offers/{offer_id}/messages", headers=customer)
    assert client.get("/me/unread", headers=customer).json()["count"] == 0


def test_agreement_needs_both_sides(client, db):
    customer, headers, request_id, offer_id = offer_between(client, db)
    rival = carrier(client, db)
    rival_offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=rival).json()

    proposal = client.post(f"/offers/{offer_id}/proposals", json={"price_km": 230, "transport_date": DAY}, headers=customer).json()
    assert proposal["kind"] == "proposal" and proposal["proposal_status"] == "pending"
    # Nothing is agreed until the other side confirms, and nobody confirms their own proposal
    assert client.get(f"/requests/{request_id}", headers=customer).json()["status"] == "has_offers"
    assert client.post(f"/messages/{proposal['id']}/accept", headers=customer).status_code == 403

    agreed = client.post(f"/messages/{proposal['id']}/accept", headers=headers)
    assert agreed.status_code == 200
    offer = agreed.json()
    assert offer["status"] == "accepted" and offer["price_km"] == 230 and offer["agreed_date"] == DAY
    assert offer["contact"]["phone"] == "062 333 444"
    assert client.get(f"/requests/{request_id}", headers=customer).json()["status"] == "agreed"

    # The other carrier is told in their own conversation
    rival_thread = client.get(f"/offers/{rival_offer['id']}/messages", headers=rival).json()
    assert rival_thread["offer"]["status"] == "rejected" and not rival_thread["can_propose"]
    assert "drugog prevoznika" in rival_thread["messages"][-1]["body"]


def test_confirmed_proposal_stays_accepted(client, db):
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 200}, headers=driver).json()
    agree(client, customer, driver, offer["id"], 200)
    db.expire_all()
    messages = client.get(f"/offers/{offer['id']}/messages", headers=driver).json()["messages"]
    assert [m["proposal_status"] for m in messages if m["kind"] == "proposal"] == ["accepted"]


def test_new_proposal_replaces_the_old_one(client, db):
    customer, headers, _, offer_id = offer_between(client, db)
    first = client.post(f"/offers/{offer_id}/proposals", json={"price_km": 200, "transport_date": DAY}, headers=customer).json()
    counter = client.post(f"/offers/{offer_id}/proposals", json={"price_km": 240, "transport_date": DAY}, headers=headers).json()

    statuses = {m["id"]: m["proposal_status"] for m in client.get(f"/offers/{offer_id}/messages", headers=customer).json()["messages"]}
    assert statuses[first["id"]] == "superseded" and statuses[counter["id"]] == "pending"
    assert client.post(f"/messages/{first['id']}/accept", headers=headers).status_code == 409

    assert client.post(f"/messages/{counter['id']}/decline", headers=customer).json()["proposal_status"] == "declined"
    assert client.post(f"/messages/{counter['id']}/accept", headers=customer).status_code == 409


def test_one_waiting_proposal_per_side(client, db):
    customer, headers, _, offer_id = offer_between(client, db)
    send = lambda price, side: client.post(f"/offers/{offer_id}/proposals", json={"price_km": price, "transport_date": DAY}, headers=side)  # noqa: E731
    can_propose = lambda side: client.get(f"/offers/{offer_id}/messages", headers=side).json()["can_propose"]  # noqa: E731
    first = send(200, headers)
    assert first.status_code == 201 and send(210, headers).status_code == 409
    assert not can_propose(headers) and can_propose(customer)
    # After an answer the same side may propose again
    client.post(f"/messages/{first.json()['id']}/decline", headers=customer)
    assert can_propose(headers) and send(190, headers).status_code == 201


def test_proposal_day_must_fit_the_request(client, db):
    customer, _, _, offer_id = offer_between(client, db)
    later = (date.fromisoformat(DAY) + timedelta(days=1)).isoformat()
    assert client.post(f"/offers/{offer_id}/proposals", json={"price_km": 200, "transport_date": later}, headers=customer).status_code == 422
    assert client.post(f"/offers/{offer_id}/proposals", json={"price_km": 0, "transport_date": DAY}, headers=customer).status_code == 422


def test_withdrawn_offer_closes_the_conversation(client, db):
    customer, headers, _, offer_id = offer_between(client, db)
    client.post(f"/offers/{offer_id}/withdraw", headers=headers)
    thread = client.get(f"/offers/{offer_id}/messages", headers=customer).json()
    assert not thread["can_write"] and not thread["can_propose"]
    assert client.post(f"/offers/{offer_id}/messages", json={"body": "Halo?"}, headers=customer).status_code == 409


def test_each_side_sees_who_they_talk_to(client, db):
    from tests.test_reviews import agreed_job

    customer, headers, _, offer_id = agreed_job(client, db)
    seen_by_customer = client.get(f"/offers/{offer_id}/messages", headers=customer).json()["other"]
    seen_by_carrier = client.get(f"/offers/{offer_id}/messages", headers=headers).json()["other"]
    assert seen_by_customer["city"] == PROFILE["base_city"] and seen_by_customer["completed_jobs"] == 1
    assert seen_by_carrier["completed_jobs"] == 1 and seen_by_carrier["rating_average"] is None
    # Contact comes only with the agreement, never in this card
    assert not {"email", "phone"} & set(seen_by_carrier)
