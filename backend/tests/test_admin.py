"""Admin: a flag on the profile, not a third role. Lists users, blocks and unblocks them, confirms a company's JIB."""

import pytest
from sqlalchemy import text

from app.config import settings
from app.models import Profile
from tests.test_carrier import new_user
from tests.test_carrier_public import uid
from tests.test_offers import REQUEST, carrier, customer_with_request


@pytest.fixture(autouse=True)
def admin_list(monkeypatch):
    allowed: list[str] = []
    monkeypatch.setattr(type(settings), "admins", property(lambda _: set(allowed)))
    return allowed


def email(db, headers) -> str:
    return db.scalar(text('SELECT email FROM "user" WHERE id = :id'), {"id": uid(headers)})


def admin(client, db, admin_list=None) -> dict:
    headers, _ = customer_with_request(client, db)
    db.get(Profile, uid(headers)).is_admin = True
    db.flush()
    if admin_list is not None:
        admin_list.append(email(db, headers))
    return headers


def test_only_admins_reach_admin(client, db, admin_list):
    customer, _ = customer_with_request(client, db)
    # Everyone else gets 404: the admin API does not exist for them
    assert client.get("/admin/users", headers=customer).status_code == 404
    assert client.get("/me/profile", headers=customer).json()["is_admin"] is False
    headers = admin(client, db, admin_list)
    assert client.get("/me/profile", headers=headers).json()["is_admin"] is True
    assert client.get("/admin/users", headers=headers).status_code == 200


def test_flag_alone_is_not_enough(client, db, admin_list):
    # The flag without the e-mail on ADMIN_EMAILS (a leaked database write, say) opens nothing
    flagged = admin(client, db)
    assert client.get("/admin/users", headers=flagged).status_code == 404
    assert client.get("/me/profile", headers=flagged).json()["is_admin"] is False

    # Neither does an e-mail on the list without the flag
    listed, _ = customer_with_request(client, db)
    admin_list.append(email(db, listed))
    assert client.get("/admin/users", headers=listed).status_code == 404

    # Nor an allowed address that was never verified
    headers = admin(client, db, admin_list)
    db.execute(text('UPDATE "user" SET "emailVerified" = false WHERE id = :id'), {"id": uid(headers)})
    assert client.get("/admin/users", headers=headers).status_code == 404

    # Changing the account's e-mail takes the rights away at once
    headers = admin(client, db, admin_list)
    db.execute(text('UPDATE "user" SET email = \'neko@drugi.ba\' WHERE id = :id'), {"id": uid(headers)})
    assert client.post(f"/admin/users/{uid(listed)}/block", json={"reason": "Spam"}, headers=headers).status_code == 404


def test_user_list_and_search(client, db, admin_list):
    headers = admin(client, db, admin_list)
    company = carrier(client, db)
    users = {u["user_id"]: u for u in client.get("/admin/users", headers=headers).json()}
    row = users[uid(company)]
    assert row["role"] == "carrier" and row["carrier"]["company_id_number"] is None and row["carrier"]["display_name"] == "Prevoz Tuzla d.o.o."
    assert row["email"].endswith("@test.ba") and row["blocked_at"] is None

    found = client.get("/admin/users", params={"q": uid(company)[-8:]}, headers=headers).json()
    assert [u["user_id"] for u in found] == [uid(company)]


def test_block_closes_everything_and_locks_the_account(client, db, admin_list):
    headers = admin(client, db, admin_list)
    customer, request_id = customer_with_request(client, db)
    other_customer, other_request = customer_with_request(client, db)
    blocked_carrier, honest = carrier(client, db), carrier(client, db)
    offer = client.post(f"/requests/{request_id}/offers", json={"price_km": 100}, headers=honest).json()
    bad_offer = client.post(f"/requests/{other_request}/offers", json={"price_km": 90}, headers=blocked_carrier).json()

    # A blocked customer's open requests are cancelled and the carriers hear about it
    assert client.post(f"/admin/users/{uid(customer)}/block", json={"reason": "Lažni oglasi"}, headers=headers).status_code == 200
    assert client.get("/me/profile", headers=customer).status_code == 423
    assert client.get("/requests/open", headers=customer).status_code == 423
    assert request_id not in [r["id"] for r in client.get("/requests/open", headers=honest).json()]
    assert [o["status"] for o in client.get("/me/offers", headers=honest).json() if o["id"] == offer["id"]] == ["rejected"]
    assert client.get("/me/notifications", headers=honest).json()["items"][0]["kind"] == "offer_rejected"

    # A blocked carrier's waiting offers are withdrawn and they leave the carrier list
    client.post(f"/admin/users/{uid(blocked_carrier)}/block", json={"reason": "Spam"}, headers=headers)
    assert [o["status"] for o in client.get(f"/requests/{other_request}/offers", headers=other_customer).json() if o["id"] == bad_offer["id"]] == []
    assert uid(blocked_carrier) not in [c["user_id"] for c in client.get("/carriers", headers=other_customer).json()]
    assert client.get(f"/carriers/{uid(blocked_carrier)}", headers=other_customer).status_code == 404

    # Unblocking opens the account again (what was cancelled stays cancelled)
    assert client.post(f"/admin/users/{uid(customer)}/unblock", headers=headers).status_code == 200
    assert client.get("/me/profile", headers=customer).status_code == 200
    assert client.post("/requests", json=REQUEST, headers=customer).status_code == 201


def test_admin_cannot_block_themselves_or_another_admin(client, db, admin_list):
    headers, other = admin(client, db, admin_list), admin(client, db, admin_list)
    for target in (headers, other):
        assert client.post(f"/admin/users/{uid(target)}/block", json={"reason": "Spam"}, headers=headers).status_code == 409
    assert client.post("/admin/users/nobody/block", json={"reason": "Spam"}, headers=headers).status_code == 404


def test_confirm_company_jib(client, db, admin_list):
    headers = admin(client, db, admin_list)
    company = carrier(client, db)
    customer, _ = customer_with_request(client, db)
    assert client.post(f"/admin/carriers/{uid(company)}/verify", json={"verified": True}, headers=headers).status_code == 200
    assert client.get(f"/carriers/{uid(company)}", headers=customer).json()["company_verified"] is True
    client.post(f"/admin/carriers/{uid(company)}/verify", json={"verified": False}, headers=headers)
    assert client.get(f"/carriers/{uid(company)}", headers=customer).json()["company_verified"] is False
    # Only carriers have a JIB to confirm
    assert client.post(f"/admin/carriers/{uid(customer)}/verify", json={"verified": True}, headers=headers).status_code == 404
    assert client.post(f"/admin/carriers/{uid(new_user(db))}/verify", json={"verified": True}, headers=headers).status_code == 404
