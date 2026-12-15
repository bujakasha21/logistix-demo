"""Checks the JWT that Better Auth (Next.js) issues.

Flow: the browser asks Next.js for a short-lived token (/api/auth/token) and
sends it as `Authorization: Bearer <token>`. We verify the signature with the
public keys Better Auth publishes at /api/auth/jwks. No shared secret needed.
"""

from dataclasses import dataclass
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import Profile

# Caches the keys, so we do not fetch JWKS on every request
jwks_client = jwt.PyJWKClient(settings.jwks_url, cache_keys=True, lifespan=3600)
bearer = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    id: str
    email: str | None
    name: str | None


def decode_token(token: str) -> dict:
    signing_key = jwks_client.get_signing_key_from_jwt(token)
    return jwt.decode(
        token,
        signing_key.key,
        algorithms=["EdDSA", "ES256", "RS256"],
        # Better Auth sets both to its base URL by default
        issuer=settings.auth_url,
        audience=settings.auth_url,
        options={"require": ["exp", "sub"]},
    )


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: Annotated[Session, Depends(get_db)],
) -> CurrentUser:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Niste prijavljeni.")
    try:
        payload = decode_token(credentials.credentials)
    except (jwt.PyJWTError, jwt.PyJWKClientError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesija je istekla. Prijavite se ponovo.")
    user = CurrentUser(id=payload["sub"], email=payload.get("email"), name=payload.get("name"))
    # 423 Locked: the frontend shows "account blocked" instead of the dashboard
    if db.scalar(select(Profile.blocked_at).where(Profile.user_id == user.id)) is not None:
        raise HTTPException(status.HTTP_423_LOCKED, "Nalog je blokiran.")
    return user


AuthUser = Annotated[CurrentUser, Depends(get_current_user)]
