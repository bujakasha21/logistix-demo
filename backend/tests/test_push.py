"""Notifications on the device: turning them on and off, who gets what, and that the browser can read them."""

import json

import http_ece
import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from sqlalchemy import select

from app import push
from app.models import PushDevice
from tests.test_carrier_public import uid
from tests.test_offers import carrier, customer_with_request

BROWSER = ec.generate_private_key(ec.SECP256R1())
SECRET = b"0123456789abcdef"
ENDPOINT = "https://fcm.googleapis.com/fcm/send/test-"


def device(name: str, endpoint: str = ENDPOINT) -> dict:
    public = BROWSER.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
    return {"endpoint": endpoint + name, "p256dh": push.encode(public), "auth": push.encode(SECRET)}


def on(client, headers, name: str) -> bool:
    return client.post("/me/push/check", json={"endpoint": ENDPOINT + name}, headers=headers).json()["on"]


def test_on_and_off_for_one_browser(client, db):
    customer, _ = customer_with_request(client, db)
    assert len(push.decode(client.get("/me/push/key", headers=customer).json()["key"])) == 65
    assert not on(client, customer, "a")
    for _ in range(2):  # Turning it on again changes nothing
        assert client.post("/me/push", json=device("a"), headers=customer).status_code == 204
    assert on(client, customer, "a")
    client.post("/me/push/off", json={"endpoint": ENDPOINT + "a"}, headers=customer)
    assert not on(client, customer, "a")


def test_a_shared_browser_belongs_to_the_last_one_who_turned_it_on(client, db):
    first, _ = customer_with_request(client, db)
    second = carrier(client, db)
    client.post("/me/push", json=device("shared"), headers=first)
    # Nobody turns off somebody else's
    client.post("/me/push/off", json={"endpoint": ENDPOINT + "shared"}, headers=second)
    assert on(client, first, "shared")
    client.post("/me/push", json=device("shared"), headers=second)
    assert on(client, second, "shared") and not on(client, first, "shared")


def test_only_the_newest_devices_are_kept(client, db):
    customer, _ = customer_with_request(client, db)
    for i in range(push.DEVICES + 2):
        client.post("/me/push", json=device(str(i)), headers=customer)
    kept = db.scalars(select(PushDevice.endpoint).where(PushDevice.user_id == uid(customer))).all()
    assert len(kept) == push.DEVICES and ENDPOINT + "0" not in kept


@pytest.mark.parametrize(
    "endpoint",
    ["http://fcm.googleapis.com/", "https://localhost:8000/", "https://169.254.169.254/", "https://fcm.googleapis.com.evil.ba/", "https://evilpush.apple.com/",
     "https://a@fcm.googleapis.com/", "https://fcm.googleapis.com:8443/", "https://[bad/"],
)
def test_only_real_push_services(client, db, endpoint):
    customer, _ = customer_with_request(client, db)
    assert client.post("/me/push", json=device("x", endpoint), headers=customer).status_code == 422
    assert push.allowed("https://web.push.apple.com/x") and push.allowed("https://updates.push.services.mozilla.com/x")


def test_an_offer_and_a_message_reach_the_device(client, db, pushes):
    customer, request_id = customer_with_request(client, db)
    chosen = carrier(client, db)
    client.post("/me/push", json=device("customer"), headers=customer)
    client.post("/me/push", json=device("carrier"), headers=chosen)
    pushes.clear()
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 250}, headers=chosen).json()
    assert [(p.endpoint, p.payload["title"], p.payload["link"]) for p in pushes] == [(ENDPOINT + "customer", "Nova ponuda: 250 KM", f"/dashboard/zahtjevi/{request_id}")]
    pushes.clear()
    # The sender hears nothing; the other side sees who writes and what
    client.post(f"/offers/{offer['id']}/messages", json={"body": "Može u petak?"}, headers=customer)
    assert [(p.endpoint, p.payload["title"], p.payload["body"]) for p in pushes] == [(ENDPOINT + "carrier", "Drugi", "Može u petak?")]


def test_the_browser_can_read_it_and_the_service_knows_us(client, db, pushes):
    customer, request_id = customer_with_request(client, db)
    client.post("/me/push", json=device("read"), headers=customer)
    pushes.clear()  # Devices turned on in the local database hear about the new request too
    client.post(f"/requests/{request_id}/offers", json={"price_km": 250}, headers=carrier(client, db))
    sent = push.request_for(pushes[0])
    text = json.loads(http_ece.decrypt(sent["content"], private_key=BROWSER, auth_secret=SECRET, version="aes128gcm"))
    assert text["title"] == "Nova ponuda: 250 KM"
    token = sent["headers"]["Authorization"].split("t=")[1].split(",")[0]
    assert jwt.decode(token, push.server_key().public_key(), algorithms=["ES256"], audience="https://fcm.googleapis.com")["sub"]


def test_a_browser_that_is_gone_is_forgotten_and_errors_stop_nothing(client, db, pushes, monkeypatch):
    customer, request_id = customer_with_request(client, db)
    for name in ("gone", "broken", "fine"):
        client.post("/me/push", json=device(name), headers=customer)
    pushes.clear()
    client.post(f"/requests/{request_id}/offers", json={"price_km": 250}, headers=carrier(client, db))
    assert len(pushes) == 3

    def answer(self, url, **_):
        if url.endswith("broken"):
            raise httpx.ConnectError("no network")
        return httpx.Response(410 if url.endswith("gone") else 201)

    class SameSession:
        __enter__ = lambda self: db
        __exit__ = lambda self, *_: None

    monkeypatch.setattr(push, "SessionLocal", SameSession)
    # Only here: the test client is an httpx.Client too
    with monkeypatch.context() as patch:
        patch.setattr(httpx.Client, "post", answer)
        push.really_send(list(pushes))
    assert not on(client, customer, "gone") and on(client, customer, "broken") and on(client, customer, "fine")
