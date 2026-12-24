"""Tests run against the local database, each inside a transaction that is rolled back.

Tokens are signed with a test key, the same way Better Auth signs them (EdDSA),
so the real `decode_token` is exercised; only the JWKS download is replaced.
"""

import time
import uuid
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import auth
from app.config import settings
from app.db import engine, get_db
from app.main import app

PRIVATE_KEY = Ed25519PrivateKey.generate()


@pytest.fixture(autouse=True)
def fake_jwks(monkeypatch):
    monkeypatch.setattr(
        auth.jwks_client,
        "get_signing_key_from_jwt",
        lambda token: SimpleNamespace(key=PRIVATE_KEY.public_key()),
    )


def make_token(user_id: str, **overrides) -> str:
    now = int(time.time())
    payload = {
        "sub": user_id,
        "email": f"{user_id}@test.ba",
        "iat": now,
        "exp": now + 900,
        "iss": settings.auth_url,
        "aud": settings.auth_url,
        **overrides,
    }
    return jwt.encode(payload, PRIVATE_KEY, algorithm="EdDSA")


@pytest.fixture
def db():
    connection = engine.connect()
    transaction = connection.begin()
    # autoflush off like SessionLocal, or the tests would hide a missing flush
    session = Session(bind=connection, autoflush=False, join_transaction_mode="create_savepoint")
    yield session
    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def user_id(db) -> str:
    """A row in Better Auth's "user" table, which profiles point to."""
    uid = f"test-{uuid.uuid4().hex[:8]}"
    db.execute(
        text(
            'INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") '
            "VALUES (:id, 'Test', :email, true, now(), now())"
        ),
        {"id": uid, "email": f"{uid}@test.ba"},
    )
    return uid


@pytest.fixture
def headers(user_id):
    return {"Authorization": f"Bearer {make_token(user_id)}"}


@pytest.fixture(autouse=True)
def outbox(monkeypatch):
    """Mails are recorded here instead of being sent, whatever the SMTP settings say."""
    from app import notify

    sent: list[tuple[str, str]] = []
    monkeypatch.setattr(notify, "send", lambda mails: sent.extend((m.to, m.title) for m in mails))
    return sent


@pytest.fixture(autouse=True)
def pushes(monkeypatch):
    """Notifications for devices are recorded here; the real sending is `push.really_send`."""
    from app import push

    sent: list[push.Push] = []
    key = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(push, "server_key", lambda: key)
    monkeypatch.setattr(push, "really_send", push.send, raising=False)
    monkeypatch.setattr(push, "send", sent.extend)
    return sent
