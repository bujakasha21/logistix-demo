"""After the agreed day both sides say whether the job happened and rate each other.

Ratings are blind: each side sees the rating it got once the other side has rated too,
or 14 days after the job, so nobody rates in revenge.
"""

from datetime import date, timedelta

from app.models import Offer
from tests.test_carrier import new_user
from tests.test_offers import agree, carrier, customer_with_request

GOOD = {"happened": True, "rating": 5, "comment": "Tačan i pažljiv."}


def agreed_job(client, db, days_ago: int = 1) -> tuple[dict, dict, int, int]:
    """A job agreed for `days_ago` days back (0 = today)."""
    customer, request_id = customer_with_request(client, db)
    headers = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 200}, headers=headers).json()
    agree(client, customer, headers, offer["id"], 200)
    db.get(Offer, offer["id"]).agreed_date = date.today() - timedelta(days=days_ago)
    db.flush()
    return customer, headers, request_id, offer["id"]


def test_review_opens_the_day_after_the_job(client, db):
    customer, headers, _, offer_id = agreed_job(client, db, days_ago=0)
    assert client.get("/me/reviews/due", headers=customer).json() == []
    assert client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer).status_code == 409

    db.get(Offer, offer_id).agreed_date = date.today() - timedelta(days=1)
    db.flush()
    [for_customer] = client.get("/me/reviews/due", headers=customer).json()
    assert for_customer["offer"]["id"] == offer_id and for_customer["as_customer"]
    assert [d["offer"]["id"] for d in client.get("/me/reviews/due", headers=headers).json()] == [offer_id]


def test_both_sides_rate_and_see_it_only_when_both_did(client, db):
    customer, headers, request_id, offer_id = agreed_job(client, db)

    assert client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer).status_code == 201
    assert client.get("/me/reviews/due", headers=customer).json() == []
    assert client.get(f"/requests/{request_id}", headers=customer).json()["status"] == "completed"
    # Blind: the carrier does not see it yet, but knows a rating is waiting for them
    mine = client.get("/me/reviews", headers=headers).json()
    assert mine["received"] == [] and mine["hidden"] == 1

    reply = {"happened": True, "rating": 4, "comment": "Sve dogovoreno kako treba."}
    assert client.post(f"/offers/{offer_id}/review", json=reply, headers=headers).status_code == 201
    assert client.get(f"/requests/{request_id}", headers=customer).json()["status"] == "rated"

    mine = client.get("/me/reviews", headers=headers).json()
    assert [r["rating"] for r in mine["received"]] == [5] and mine["received"][0]["comment"] == "Tačan i pažljiv."
    assert mine["average"] == 5 and mine["count"] == 1 and [r["rating"] for r in mine["given"]] == [4]
    # Customers see the carrier's average on the next offer
    _, other_request = customer_with_request(client, db)
    offer = client.post(f"/requests/{other_request}/offers", json={"price_km": 100}, headers=headers).json()
    assert offer["carrier"]["rating_average"] == 5 and offer["carrier"]["rating_count"] == 1


def test_rating_shows_after_14_days_without_the_other_side(client, db):
    customer, headers, _, offer_id = agreed_job(client, db, days_ago=15)
    client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer)
    assert [r["rating"] for r in client.get("/me/reviews", headers=headers).json()["received"]] == [5]


def test_review_rules(client, db):
    customer, headers, _, offer_id = agreed_job(client, db)
    assert client.post(f"/offers/{offer_id}/review", json=GOOD, headers=new_user(db)).status_code == 404
    assert client.post(f"/offers/{offer_id}/review", json={"happened": True, "comment": "bez ocjene"}, headers=customer).status_code == 422
    assert client.post(f"/offers/{offer_id}/review", json={**GOOD, "rating": 6}, headers=customer).status_code == 422
    client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer)
    assert client.post(f"/offers/{offer_id}/review", json=GOOD, headers=customer).status_code == 409


def test_job_that_did_not_happen_is_not_completed(client, db):
    customer, _, request_id, offer_id = agreed_job(client, db)
    answer = {"happened": False, "comment": "Prevoznik nije došao."}
    assert client.post(f"/offers/{offer_id}/review", json=answer, headers=customer).status_code == 201
    assert client.get(f"/requests/{request_id}", headers=customer).json()["status"] == "agreed"
