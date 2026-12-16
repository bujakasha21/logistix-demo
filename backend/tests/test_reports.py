"""Reports to the admin, and the admin's overview and job list."""

from datetime import date, timedelta

from sqlalchemy import update

from app.models import Offer, Profile, Review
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
    sent = send(client, customer, "offer", offer["id"])
    assert sent.status_code == 201
    row = next(r for r in client.get("/admin/reports", headers=headers).json() if r["id"] == sent.json()["id"])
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
    assert send(client, customer, "carrier", uid(driver)).status_code == 201
    assert [r["subject_reports"] for r in client.get("/admin/reports", headers=headers).json() if r["subject"]["user_id"] == uid(driver)] == [2, 2]


def test_only_what_the_user_sees_can_be_reported(client, db):
    customer, chosen, other, request_id = private_request(client, db)
    assert send(client, other, "request", request_id).status_code == 404
    assert send(client, chosen, "request", request_id).status_code == 201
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


def reported(client, db, admin_list):  # noqa: F811
    """The admin, the reporter (customer), the reported carrier, and a report from their conversation."""
    headers = admin(client, db, admin_list)
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=driver).json()
    client.post(f"/offers/{offer['id']}/messages", json={"body": "Uplati mi unaprijed"}, headers=driver)
    return headers, customer, driver, send(client, customer, "offer", offer["id"]).json()["id"]


def write(client, headers, report_id, to=None, **data):
    path = f"/admin/reports/{report_id}/messages" if to else f"/me/reports/{report_id}/messages"
    return client.post(path, json={**data, **({"to": to} if to else {})}, headers=headers)


def test_admin_talks_to_the_reporter(client, db, admin_list, outbox):  # noqa: F811
    headers, customer, driver, rid = reported(client, db, admin_list)
    outbox.clear()
    assert write(client, headers, rid, "reporter", body="Imaš li sliku?").status_code == 201
    assert write(client, headers, rid, "reporter", body="Ili poruku?").status_code == 201
    # Two messages, one line in the bell and one mail, and no text of theirs in it
    assert len(outbox) == 1 and "sliku" not in str(outbox)
    mine = client.get("/me/reports", headers=customer).json()
    assert [(r["id"], r["to_answer"], r["about_me"]) for r in mine] == [(rid, True, False)]

    photo = f"/api/report-photos/{uid(customer)}-abc.png"
    assert write(client, customer, rid, body="  ", photos=[]).status_code == 422
    assert write(client, customer, rid, photos=[f"/api/report-photos/{uid(driver)}-abc.png"]).status_code == 422  # not their upload
    assert write(client, customer, rid, photos=[photo]).status_code == 201
    detail = client.get(f"/admin/reports/{rid}", headers=headers).json()
    assert detail["to_answer"] and detail["reporter_messages"][-1]["photos"] == [photo] and detail["subject_messages"] == []
    assert client.get("/me/reports", headers=customer).json()[0]["to_answer"] is False

    # Evidence: the reporter and the admin only
    seen = lambda who: client.get(f"/report-photos/{photo.split('/')[-1]}", headers=who).status_code
    assert (seen(customer), seen(headers), seen(driver)) == (204, 204, 404)

    client.post(f"/admin/reports/{rid}/close", json={"status": "dismissed"}, headers=headers)
    assert client.get("/me/notifications", headers=customer).json()["items"][0]["kind"] == "report_closed"
    assert write(client, customer, rid, body="Još nešto").status_code == 409
    assert write(client, headers, rid, "reporter", body="Još nešto").status_code == 409


def test_the_reported_person_learns_only_what_the_admin_writes(client, db, admin_list):  # noqa: F811
    headers, customer, driver, rid = reported(client, db, admin_list)
    assert client.get("/me/reports", headers=driver).json() == []
    assert client.get(f"/me/reports/{rid}", headers=driver).status_code == 404
    assert write(client, driver, rid, body="Nisam ja").status_code == 404

    write(client, headers, rid, "reporter", body="Tajno pitanje")
    write(client, headers, rid, "subject", body="Objasni nam")
    thread = client.get(f"/me/reports/{rid}", headers=driver)
    assert [m["body"] for m in thread.json()["messages"]] == ["Objasni nam"]
    assert thread.json()["about_me"] and (thread.json()["reason"], thread.json()["details"], thread.json()["subject_name"]) == (None, None, None)
    assert BODY["details"] not in thread.text and uid(customer) not in thread.text
    assert write(client, driver, rid, body="Sve je dogovoreno").status_code == 201
    assert "Sve je dogovoreno" not in client.get(f"/me/reports/{rid}", headers=customer).text
    # How it ended is not their business either
    client.post(f"/admin/reports/{rid}/close", json={"status": "dismissed"}, headers=headers)
    assert client.get(f"/me/reports/{rid}", headers=driver).json()["status"] == "resolved"


def test_only_the_two_people_and_the_admin(client, db, admin_list):  # noqa: F811
    headers, customer, driver, rid = reported(client, db, admin_list)
    stranger = carrier(client, db)
    assert client.get(f"/me/reports/{rid}", headers=stranger).status_code == 404
    assert write(client, stranger, rid, body="Halo").status_code == 404
    for who in (stranger, customer, driver):
        assert client.get(f"/admin/reports/{rid}", headers=who).status_code == 404
        assert write(client, who, rid, "subject", body="Halo").status_code == 404
    assert client.get("/report-photos/nema.png", headers=headers).status_code == 404
    # A blocked account cannot answer, so there is no point in asking
    client.post(f"/admin/users/{uid(driver)}/block", json={"reason": "Prevara"}, headers=headers)
    assert write(client, headers, rid, "subject", body="Halo").status_code == 409


def test_admin_sees_the_facts_and_the_reported_conversation(client, db, admin_list):  # noqa: F811
    headers, customer, driver, rid = reported(client, db, admin_list)
    twin = carrier(client, db)
    db.execute(update(Profile).where(Profile.user_id == uid(driver)).values(phone="065 123 456"))
    db.execute(update(Profile).where(Profile.user_id == uid(twin)).values(phone="+387 65 123 456"))
    detail = client.get(f"/admin/reports/{rid}", headers=headers).json()
    assert ("subject", "Uplati mi unaprijed") in [(m["author"], m["body"]) for m in detail["conversation"]]
    facts = detail["subject_facts"]
    assert facts["phone_shared_with"] == 1 and facts["reported_by"] == 1 and facts["email_verified"] and facts["completed_jobs"] == 0
    assert detail["reporter_facts"]["reports_sent"] == 1
    # A report from the profile opens no conversation
    other = send(client, twin, "carrier", uid(driver)).json()["id"]
    assert client.get(f"/admin/reports/{other}", headers=headers).json()["conversation"] == []


def test_evidence_goes_away_with_the_account(client, db, admin_list):  # noqa: F811
    _, customer, _, rid = reported(client, db, admin_list)
    photo = f"/api/report-photos/{uid(customer)}-abc.png"
    write(client, customer, rid, photos=[photo])
    assert client.delete("/me", headers=customer).json()["reports"] == [photo]
