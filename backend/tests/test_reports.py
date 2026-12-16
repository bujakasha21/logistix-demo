"""Reports to the admin, and the admin's overview and job list."""

from datetime import date, timedelta

from sqlalchemy import update

from app.models import Offer, Review
from tests.test_admin import admin, admin_list  # noqa: F401  (the fixture keeps the real ADMIN_EMAILS out)
from tests.test_carrier import new_user
from tests.test_carrier_public import private_request, uid
from tests.test_offers import agree, carrier, customer_with_request

BODY = {"reason": "fraud", "details": "Traži novac unaprijed"}


def send(client, headers, target, id):
    return client.post("/reports", json={**BODY, "target": target, "id": str(id)}, headers=headers)


def test_report_reaches_the_admin(client, db, admin_list, outbox):  # noqa: F811
    headers = admin(client, db, admin_list)
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=driver).json()
    outbox.clear()

    # From a conversation the report is about the other side
    assert send(client, customer, "offer", offer["id"]).status_code == 204
    row = client.get("/admin/reports", headers=headers).json()[0]
    assert (row["reporter"]["user_id"], row["subject"]["user_id"]) == (uid(customer), uid(driver))
    assert row["source"] == "conversation" and row["status"] == "open" and row["route"] == "Tuzla → Sarajevo"
    assert client.get("/me/notifications", headers=headers).json()["items"][0]["kind"] == "report"
    assert len(outbox) == 1 and BODY["details"] not in str(outbox)
    # The reported side hears nothing about it
    assert "report" not in [n["kind"] for n in client.get("/me/notifications", headers=driver).json()["items"]]

    # A second one waits until the first is closed
    assert send(client, customer, "carrier", uid(driver)).status_code == 409
    close = f"/admin/reports/{row['id']}/close"
    assert client.post(close, json={"status": "resolved"}, headers=customer).status_code == 404
    assert client.post(close, json={"status": "open"}, headers=headers).status_code == 409
    assert client.post(close, json={"status": "resolved"}, headers=headers).json()["closed_at"] is not None
    assert client.post(close, json={"status": "dismissed"}, headers=headers).status_code == 409
    assert send(client, customer, "carrier", uid(driver)).status_code == 204
    assert [r["subject_reports"] for r in client.get("/admin/reports", headers=headers).json() if r["subject"]["user_id"] == uid(driver)] == [2, 2]


def test_only_what_the_user_sees_can_be_reported(client, db):
    customer, chosen, other, request_id = private_request(client, db)
    assert send(client, other, "request", request_id).status_code == 404
    assert send(client, chosen, "request", request_id).status_code == 204
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=chosen).json()
    assert send(client, other, "offer", offer["id"]).status_code == 404
    assert send(client, customer, "request", request_id).status_code == 409  # their own
    assert send(client, chosen, "carrier", uid(chosen)).status_code == 409
    for bad in ("nobody", "²", "99999999999999"):
        assert send(client, customer, "request", bad).status_code == 404
    assert send(client, customer, "carrier", "nobody").status_code == 404
    assert send(client, new_user(db), "carrier", uid(chosen)).status_code == 403  # no role yet


def test_overview_and_jobs(client, db, admin_list):  # noqa: F811
    headers = admin(client, db, admin_list)
    for path in ("/admin/overview", "/admin/jobs", "/admin/reports"):
        assert client.get(path, headers=new_user(db)).status_code == 404
    before = client.get("/admin/overview", headers=headers).json()

    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 200}, headers=driver).json()
    agree(client, customer, driver, offer["id"], 180)
    now = client.get("/admin/overview", headers=headers).json()
    change = lambda key, after: after[key] - before[key]
    assert [change(k, now) for k in ("users", "carriers", "requests", "offers")] == [2, 1, 1, 1]
    assert (change("jobs_upcoming", now), change("upcoming_km", now), change("jobs_done", now)) == (1, 180, 0)

    # Once the agreed day has passed the job is done and its value is in that month
    db.execute(update(Offer).where(Offer.id == offer["id"]).values(agreed_date=date.today() - timedelta(days=1)))
    now = client.get("/admin/overview", headers=headers).json()
    assert (change("jobs_upcoming", now), change("jobs_done", now), change("done_km", now)) == (0, 1, 180)
    assert sum(m["earned_km"] for m in now["months"]) - sum(m["earned_km"] for m in before["months"]) == 180

    job = next(j for j in client.get("/admin/jobs", headers=headers).json() if j["id"] == request_id)
    assert (job["carrier_id"], job["price_km"], job["offers"], job["status"]) == (uid(driver), 180, 1, "agreed")
    found = client.get("/admin/jobs", params={"q": uid(customer)}, headers=headers).json()
    assert [j["id"] for j in found] == [request_id]

    # A job one side says did not happen is not counted
    db.add(Review(offer_id=offer["id"], author_id=uid(customer), subject_id=uid(driver), happened=False))
    db.flush()
    assert client.get("/admin/overview", headers=headers).json()["done_km"] == before["done_km"]
