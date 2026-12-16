"""Reporting another user to the admin. The reported side is not told who reported them, or that anyone did."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import limits
from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, Profile, Report, ReportStatus
from app.notify import notify
from app.routers.admin import is_admin
from app.routers.messages import is_customer, own_offer
from app.routers.offers import visible_request
from app.schemas import ReportIn

router = APIRouter(tags=["reports"])

ALREADY = "Ovog korisnika si već prijavio. Administrator će pogledati prijavu."


def number(value: str) -> int:
    # Up to 9 digits: more does not fit the id column
    if not (value.isascii() and value.isdigit() and len(value) <= 9):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ne postoji.")
    return int(value)


@router.post("/reports", status_code=status.HTTP_204_NO_CONTENT)
def report(data: ReportIn, user: AuthUser, db: Session = Depends(get_db)):
    """Only what the user can see can be reported; who it is about is worked out here, not sent by the browser."""
    if db.get(Profile, user.id) is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Prvo izaberi ulogu.")
    request_id = offer_id = None
    if data.target == "carrier":
        if db.get(CarrierProfile, data.id) is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Prevoznik ne postoji.")
        subject_id = data.id
    elif data.target == "request":
        request, _ = visible_request(db, number(data.id), user.id)
        request_id, subject_id = request.id, request.customer_id
    else:
        offer = own_offer(db, number(data.id), user.id)
        offer_id, request_id = offer.id, offer.request_id
        subject_id = offer.carrier_id if is_customer(offer, user.id) else offer.request.customer_id
    if subject_id == user.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ne možeš prijaviti sebe.")

    waiting = select(Report.id).where(Report.reporter_id == user.id, Report.subject_id == subject_id, Report.status == ReportStatus.OPEN)
    if db.scalar(waiting) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, ALREADY)
    limits.check(db, user.id, "report")
    db.add(
        Report(
            reporter_id=user.id,
            subject_id=subject_id,
            request_id=request_id,
            offer_id=offer_id,
            reason=data.reason,
            details=data.details.strip(),
        )
    )
    for admin in db.scalars(select(Profile).where(Profile.is_admin)).all():
        if is_admin(db, admin):
            # No details here: a notification also goes out as a mail
            notify(db, admin.user_id, "report", "Nova prijava korisnika", "/dashboard/admin/prijave", "Pogledaj je u administraciji.")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, ALREADY) from None
