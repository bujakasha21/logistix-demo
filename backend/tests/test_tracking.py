from sqlalchemy import select

from app.models import Notification

from tests.test_offers import agree, carrier, customer_with_request


def job(client, db) -> tuple[dict, dict, int, int]:
    """An agreed job: customer, carrier, request id, offer id."""
    customer, request_id = customer_with_request(client, db)
    driver = carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 300}, headers=driver).json()
    agree(client, customer, driver, offer["id"], 300)
    return customer, driver, request_id, offer["id"]


def test_steps_go_forward_and_the_customer_sees_them(client, db):
    customer, driver, request_id, offer_id = job(client, db)
    assert client.post(f"/offers/{offer_id}/stage", json={"stage": "started"}, headers=driver).status_code == 200
    assert client.post(f"/offers/{offer_id}/stage", json={"stage": "loaded"}, headers=driver).status_code == 200
    # Back is not possible, neither is the same step twice
    assert client.post(f"/offers/{offer_id}/stage", json={"stage": "started"}, headers=driver).status_code == 409

    seen = next(o for o in client.get(f"/requests/{request_id}/offers", headers=customer).json() if o["id"] == offer_id)
    assert [s["stage"] for s in seen["tracking"]["steps"]] == ["started", "loaded"]

    customer_id = client.get("/me/profile", headers=customer).json()["user_id"]
    titles = db.scalars(select(Notification.title).where(Notification.user_id == customer_id, Notification.kind == "tracking")).all()
    assert titles == ["Prevoznik je krenuo po robu", "Roba je utovarena"]


def test_location_only_on_the_road_and_cleared_after_delivery(client, db):
    customer, driver, request_id, offer_id = job(client, db)
    where = {"lat": 44.2, "lng": 18.1}
    assert client.post(f"/offers/{offer_id}/location", json=where, headers=driver).status_code == 409

    client.post(f"/offers/{offer_id}/stage", json={"stage": "on_the_way"}, headers=driver)
    assert client.post(f"/offers/{offer_id}/location", json=where, headers=driver).status_code == 204
    tracking = client.get(f"/requests/{request_id}/offers", headers=customer).json()[0]["tracking"]
    assert (float(tracking["lat"]), float(tracking["lng"])) == (44.2, 18.1)

    client.post(f"/offers/{offer_id}/stage", json={"stage": "delivered"}, headers=driver)
    tracking = client.get(f"/requests/{request_id}/offers", headers=customer).json()[0]["tracking"]
    assert tracking["lat"] is None
    assert client.post(f"/offers/{offer_id}/location", json=where, headers=driver).status_code == 409


def test_only_the_carrier_of_an_agreed_job_tracks(client, db):
    customer, driver, request_id, offer_id = job(client, db)
    assert client.post(f"/offers/{offer_id}/stage", json={"stage": "started"}, headers=customer).status_code == 404
    assert client.post(f"/offers/{offer_id}/stage", json={"stage": "started"}, headers=carrier(client, db)).status_code == 404

    _, waiting_request = customer_with_request(client, db)
    other = carrier(client, db)
    pending = client.post(f"/requests/{waiting_request}/offers", json={"price_km": 200}, headers=other).json()
    assert client.post(f"/offers/{pending['id']}/stage", json={"stage": "started"}, headers=other).status_code == 409
    assert pending["tracking"] is None


def tracking(client, request_id, customer):
    return client.get(f"/requests/{request_id}/offers", headers=customer).json()[0]["tracking"]


def test_problem_on_the_road_reaches_the_customer_and_ends(client, db):
    customer, driver, request_id, offer_id = job(client, db)
    url = f"/offers/{offer_id}/problem"
    # Not before the drive starts
    assert client.post(url, json={"kind": "tyre"}, headers=driver).status_code == 409
    client.post(f"/offers/{offer_id}/stage", json={"stage": "on_the_way"}, headers=driver)

    problem = {"kind": "breakdown", "note": " Čekam šlep službu. ", "location": {"lat": 44.2, "lng": 18.1}}
    assert client.post(url, json=problem, headers=customer).status_code == 404
    assert client.post(url, json=problem, headers=driver).status_code == 200
    assert client.post(url, json=problem, headers=driver).status_code == 409
    seen = tracking(client, request_id, customer)
    assert (seen["problem"]["kind"], seen["problem"]["note"], float(seen["lat"])) == ("breakdown", "Čekam šlep službu.", 44.2)

    assert client.delete(url, headers=customer).status_code == 404
    assert client.delete(url, headers=driver).status_code == 200
    assert client.delete(url, headers=driver).status_code == 409
    assert tracking(client, request_id, customer)["problem"] is None

    customer_id = client.get("/me/profile", headers=customer).json()["user_id"]
    titles = db.scalars(select(Notification.title).where(Notification.user_id == customer_id).order_by(Notification.id)).all()
    assert titles[-2:] == ["Kvar na vozilu: prevoz stoji", "Prevoz se nastavlja"]


def test_the_next_step_ends_a_problem_and_location_is_optional(client, db):
    customer, driver, request_id, offer_id = job(client, db)
    client.post(f"/offers/{offer_id}/stage", json={"stage": "on_the_way"}, headers=driver)
    client.post(f"/offers/{offer_id}/problem", json={"kind": "other"}, headers=driver)
    assert tracking(client, request_id, customer)["lat"] is None
    client.post(f"/offers/{offer_id}/stage", json={"stage": "delivered"}, headers=driver)
    assert tracking(client, request_id, customer)["problem"] is None
