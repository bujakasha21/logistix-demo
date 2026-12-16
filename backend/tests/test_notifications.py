"""The bell: who hears about what, by notification and by mail, and marking it read."""

from tests.test_carrier_public import uid
from tests.test_offers import REQUEST, agree, carrier, customer_with_request
from tests.test_reviews import GOOD, agreed_job


def bell(client, headers) -> dict:
    return client.get("/me/notifications", headers=headers).json()


def kinds(client, headers) -> list[str]:
    return [n["kind"] for n in bell(client, headers)["items"]]


def test_offer_proposal_and_agreement_reach_the_other_side(client, db, outbox):
    customer, request_id = customer_with_request(client, db)
    outbox.clear()  # carriers already in the area heard about the request
    chosen, other = carrier(client, db), carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 250}, headers=chosen).json()
    client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=other)

    customer_bell = bell(client, customer)
    assert [n["kind"] for n in customer_bell["items"]] == ["offer_new", "offer_new"] and customer_bell["unread"] == 2
    assert customer_bell["items"][0]["link"] == f"/dashboard/zahtjevi/{request_id}"
    # A second offer on the same request is refused and notifies nobody
    client.post(f"/requests/{request_id}/offers", json={"price_km": 240}, headers=chosen)
    assert len(bell(client, customer)["items"]) == 2

    agree(client, customer, chosen, offer["id"], 240)
    assert kinds(client, customer)[0] == "proposal"
    assert kinds(client, chosen) == ["agreed"]
    assert kinds(client, other) == ["offer_rejected"]
    assert len(outbox) == 5 and all("@test.ba" in to for to, _ in outbox)


def test_reject_and_private_request(client, db):
    customer, request_id = customer_with_request(client, db)
    headers = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=headers).json()
    client.post(f"/offers/{offer['id']}/reject", headers=customer)
    assert kinds(client, headers) == ["offer_rejected"]

    client.post("/requests", json={**REQUEST, "target_carrier_id": uid(headers)}, headers=customer)
    assert kinds(client, headers)[0] == "private_request"


def test_review_tells_the_other_side_without_showing_it(client, db):
    customer, headers, _, offer_id = agreed_job(client, db)
    client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer)
    first = bell(client, headers)["items"][0]
    assert first["kind"] == "review" and "5" not in first["title"]

    client.post(f"/offers/{offer_id}/review", json=GOOD, headers=headers)
    assert kinds(client, customer)[0] == "review" and kinds(client, headers)[0] == "review"


def test_mark_read(client, db):
    customer, request_id = customer_with_request(client, db)
    for _ in range(2):
        client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=carrier(client, db))
    first = bell(client, customer)["items"][0]["id"]

    assert client.post(f"/me/notifications/{first}/read", headers=customer).status_code == 204
    assert bell(client, customer)["unread"] == 1
    # Someone else's notification does not exist for this user
    assert client.post(f"/me/notifications/{first}/read", headers=carrier(client, db)).status_code == 404
    client.post("/me/notifications/read", headers=customer)
    assert bell(client, customer)["unread"] == 0


def test_failed_action_sends_nothing(client, db, outbox):
    customer, request_id = customer_with_request(client, db)
    outbox.clear()
    headers = carrier(client, db)
    client.post(f"/requests/{request_id}/cancel", headers=customer)
    assert client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=headers).status_code == 409
    assert outbox == [] and bell(client, customer)["items"] == []
