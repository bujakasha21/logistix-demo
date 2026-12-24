"""Notifications on the phone or computer itself (Web Push), also while LogistiX is closed.

A browser that allows them gives us an address at its maker's push service (Google, Apple, Mozilla, Microsoft)
and two keys. The text is encrypted with those keys, so the service in between cannot read it.
Like mails, pushes wait on the session and go out after the commit (app/notify.py). Without VAPID_PRIVATE_KEY nothing is sent.
"""

import json
import logging
import time
from base64 import urlsafe_b64decode, urlsafe_b64encode
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from functools import cache
from urllib.parse import urlsplit

import http_ece
import httpx
import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import SessionLocal
from app.models import PushDevice

log = logging.getLogger("logistix.push")

# The server calls addresses that browsers send in, so only the real push services are let through
SERVICES = ("fcm.googleapis.com", "jmt17.google.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com")
# A phone that was off gets it up to a day later
TTL = 24 * 60 * 60
DEVICES = 10


def decode(value: str) -> bytes:
    return urlsafe_b64decode(value + "=" * (-len(value) % 4))


def encode(value: bytes) -> str:
    return urlsafe_b64encode(value).rstrip(b"=").decode()


def allowed(endpoint: str) -> bool:
    try:
        url = urlsplit(endpoint)
        host, port = url.hostname or "", url.port
    except ValueError:
        return False
    return url.scheme == "https" and port in (None, 443) and "@" not in url.netloc and any(host == s or host.endswith("." + s) for s in SERVICES)


@cache
def server_key() -> ec.EllipticCurvePrivateKey | None:
    """Proves to the push services that a message is from us."""
    return ec.derive_private_key(int.from_bytes(decode(settings.vapid_private_key)), ec.SECP256R1()) if settings.vapid_private_key else None


def public_key() -> str | None:
    """Browsers ask for it when somebody turns notifications on."""
    key = server_key()
    return key and encode(key.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint))


@dataclass
class Push:
    endpoint: str
    p256dh: str
    auth: str
    payload: dict


def queue(db: Session, user_id: str, title: str, link: str, body: str | None, tag: str) -> None:
    """To every device of the user. A newer one with the same tag takes the place of the older on the screen."""
    if server_key() is None:
        return
    # Push services take at most 4 KB
    payload = {"title": title[:200], "body": (body or "")[:300], "link": link, "tag": tag}
    for device in db.scalars(select(PushDevice).where(PushDevice.user_id == user_id)):
        db.info.setdefault("pushes", []).append(Push(device.endpoint, device.p256dh, device.auth, payload))


def request_for(push: Push) -> dict:
    """The encrypted body and the headers (RFC 8291 and 8292)."""
    service = urlsplit(push.endpoint)
    token = jwt.encode(
        {"aud": f"{service.scheme}://{service.netloc}", "exp": int(time.time()) + 12 * 60 * 60, "sub": settings.app_url},
        server_key(),
        algorithm="ES256",
    )
    return {
        "content": http_ece.encrypt(
            json.dumps(push.payload, ensure_ascii=False).encode(),
            private_key=ec.generate_private_key(ec.SECP256R1()),
            dh=decode(push.p256dh),
            auth_secret=decode(push.auth),
            version="aes128gcm",
        ),
        "headers": {
            "Authorization": f"vapid t={token}, k={public_key()}",
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            "TTL": str(TTL),
            "Urgency": "high",
        },
    }


def send(pushes: list[Push]) -> None:
    """All at once, each with a short limit: the API answers only when they are out."""
    with httpx.Client(timeout=5) as client:

        def one(push: Push) -> str | None:
            try:
                answer = client.post(push.endpoint, **request_for(push))
            except Exception:  # A failed push must not break the action that caused it
                log.exception("Push nije poslan")
                return None
            if answer.status_code in (404, 410):  # Turned off in the browser, or the app was removed
                return push.endpoint
            if answer.is_error:
                log.error("Push nije poslan: %s %s", answer.status_code, answer.text[:200])
            return None

        with ThreadPoolExecutor(max_workers=10) as pool:
            gone = [endpoint for endpoint in pool.map(one, pushes) if endpoint]
    if gone:
        try:
            with SessionLocal() as db:
                db.execute(delete(PushDevice).where(PushDevice.endpoint.in_(gone)))
                db.commit()
        except Exception:
            log.exception("Stari uređaji nisu obrisani")
