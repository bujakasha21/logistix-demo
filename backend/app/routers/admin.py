"""Admin: the user list, blocking, and confirming a company's JIB. Only profiles with is_admin."""

from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import column, func, or_, select, table
from sqlalchemy.orm import Session, selectinload

from app.auth import AuthUser, CurrentUser
from app.chat import system_message
from app.config import settings
from app.db import get_db
from app.models import CarrierProfile, Offer, OfferStatus, Profile, RequestStatus, TransportRequest
from app.notify import notify
from app.routers.offers import refresh_request_status
from app.routers.requests import OPEN
from app.schemas import AdminCarrier, AdminUser, BlockIn, VerifyIn

router = APIRouter(prefix="/admin", tags=["admin"])

# Better Auth's own table, only read here
auth_user = table("user", column("id"), column("name"), column("email"), column("emailVerified"))


def is_admin(db: Session, profile: Profile | None) -> bool:
    """Both locks: the flag on the profile and the account's own verified e-mail on ADMIN_EMAILS.
    The e-mail comes from the auth table, not from the token, so it is the one the account has now."""
    if profile is None or not profile.is_admin:
        return False
    row = db.execute(
        select(auth_user.c.email, auth_user.c.emailVerified).where(auth_user.c.id == profile.user_id)
    ).first()
    return row is not None and row.emailVerified and (row.email or "").lower() in settings.admins


def require_admin(user: AuthUser, db: Session = Depends(get_db)) -> CurrentUser:
    # 404, not 403: for everyone else the admin API does not exist
    if not is_admin(db, db.get(Profile, user.id)):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    return user


Admin = Annotated[CurrentUser, Depends(require_admin)]


def admin_rows(db: Session, user_ids: list[str] | None = None, q: str = "") -> list[AdminUser]:
    """Profiles with their Better Auth name and email, newest first."""
    query = (
        select(Profile, auth_user.c.name, auth_user.c.email)
        .join(auth_user, auth_user.c.id == Profile.user_id)
        .options(selectinload(Profile.carrier))
        .order_by(Profile.created_at.desc())
        .limit(300)
    )
    if user_ids is not None:
        query = query.where(Profile.user_id.in_(user_ids))
    if q.strip():
        like = f"%{q.strip().lower()}%"
        query = query.where(
            or_(
                func.lower(auth_user.c.name).like(like),
                func.lower(auth_user.c.email).like(like),
                func.lower(Profile.user_id).like(like),
                Profile.user_id.in_(select(CarrierProfile.user_id).where(func.lower(CarrierProfile.display_name).like(like))),
            )
        )
    counts = dict(db.execute(select(TransportRequest.customer_id, func.count()).group_by(TransportRequest.customer_id)).all())
    offers = dict(db.execute(select(Offer.carrier_id, func.count()).group_by(Offer.carrier_id)).all())
    return [
        AdminUser(
            user_id=p.user_id,
            name=name,
            email=email,
            role=p.role,
            is_admin=p.is_admin and (email or "").lower() in settings.admins,
            created_at=p.created_at,
            blocked_at=p.blocked_at,
            blocked_reason=p.blocked_reason,
            requests=counts.get(p.user_id, 0),
            offers=offers.get(p.user_id, 0),
            carrier=AdminCarrier.model_validate(p.carrier) if p.carrier else None,
        )
        for p, name, email in db.execute(query)
    ]


@router.get("/users", response_model=list[AdminUser])
def users(_: Admin, db: Session = Depends(get_db), q: str = ""):
    return admin_rows(db, q=q)


@router.post("/users/{user_id}/block", response_model=AdminUser)
def block(user_id: str, data: BlockIn, admin: Admin, db: Session = Depends(get_db)):
    """Lock the account; close what is still open: their requests are cancelled, their waiting offers withdrawn."""
    profile = db.get(Profile, user_id, with_for_update=True)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Korisnik ne postoji.")
    if is_admin(db, profile) or user_id == admin.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Administrator se ne može blokirati.")
    profile.blocked_at = profile.blocked_at or datetime.now(timezone.utc)
    profile.blocked_reason = data.reason.strip()

    for request in db.scalars(select(TransportRequest).where(TransportRequest.customer_id == user_id, TransportRequest.status.in_(OPEN))):
        request.status = RequestStatus.CANCELLED
        for offer in db.scalars(select(Offer).where(Offer.request_id == request.id, Offer.status == OfferStatus.PENDING)):
            offer.status = OfferStatus.REJECTED
            system_message(db, offer.id, "Zahtjev je zatvoren.")
            notify(db, offer.carrier_id, "offer_rejected", "Zahtjev je otkazan", f"/dashboard/ture/{request.id}",
                   f"{request.pickup_city} → {request.dropoff_city} više nije aktivan.")
    for offer in db.scalars(select(Offer).where(Offer.carrier_id == user_id, Offer.status == OfferStatus.PENDING)):
        offer.status = OfferStatus.WITHDRAWN
        system_message(db, offer.id, "Ponuda je povučena.")
        refresh_request_status(db, offer.request)
    db.commit()
    return admin_rows(db, [user_id])[0]


@router.post("/users/{user_id}/unblock", response_model=AdminUser)
def unblock(user_id: str, _: Admin, db: Session = Depends(get_db)):
    """Open the account again; what was cancelled when blocking stays cancelled."""
    profile = db.get(Profile, user_id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Korisnik ne postoji.")
    profile.blocked_at = None
    profile.blocked_reason = None
    db.commit()
    return admin_rows(db, [user_id])[0]


@router.post("/carriers/{user_id}/verify", response_model=AdminUser)
def verify(user_id: str, data: VerifyIn, _: Admin, db: Session = Depends(get_db)):
    """Confirm (or take back) that the carrier's JIB belongs to a real company: the check mark on their profile."""
    profile = db.get(Profile, user_id)
    carrier = db.get(CarrierProfile, user_id)
    if profile is None or carrier is None or profile.role != "carrier":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prevoznik ne postoji.")
    carrier.company_verified = data.verified
    db.commit()
    return admin_rows(db, [user_id])[0]
