"""Admin: the overview, users, jobs and reports. Only profiles with is_admin."""

from datetime import date, datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import column, func, or_, select, table
from sqlalchemy.orm import Session, selectinload

from app.auth import AuthUser, CurrentUser
from app.chat import system_message
from app.config import settings
from app.db import get_db
from app.models import CarrierProfile, Offer, OfferStatus, Profile, Report, ReportStatus, RequestStatus, Review, Role, TransportRequest
from app.notify import notify
from app.routers.analytics import job_day, month_keys
from app.routers.offers import refresh_request_status
from app.routers.requests import OPEN, expire_overdue
from app.schemas import (
    AdminCarrier,
    AdminJob,
    AdminOverview,
    AdminReport,
    AdminUser,
    BlockIn,
    MonthStats,
    ReportClose,
    ReportPerson,
    VerifyIn,
)
from app.users import DELETED_ID, auth_users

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
        .where(Profile.user_id != DELETED_ID)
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


@router.get("/overview", response_model=AdminOverview)
def overview(_: Admin, db: Session = Depends(get_db)):
    """The whole marketplace in numbers. The money is what customers and carriers agreed on; none of it goes through LogistiX."""
    expire_overdue(db)
    today = date.today()
    count = lambda model, *where: db.scalar(select(func.count()).select_from(model).where(*where)) or 0

    # An agreed job that either side says did not happen is not counted
    failed = select(Review.offer_id).where(Review.happened.is_(False))
    jobs = db.scalars(
        select(Offer).options(selectinload(Offer.request)).where(Offer.status == OfferStatus.ACCEPTED, Offer.id.not_in(failed))
    ).all()
    done = [o for o in jobs if job_day(o) < today]
    upcoming = [o for o in jobs if job_day(o) >= today]

    months = {key: MonthStats(month=key, offers=0, jobs=0, earned_km=0) for key in month_keys(today, 6)}
    sent = func.to_char(Offer.created_at, "YYYY-MM")
    for key, offers in db.execute(select(sent, func.count()).where(Offer.status != OfferStatus.WITHDRAWN).group_by(sent)):
        if key in months:
            months[key].offers = offers
    for o in done:
        key = f"{job_day(o):%Y-%m}"
        if key in months:
            months[key].jobs += 1
            months[key].earned_km += o.price_km

    return AdminOverview(
        users=count(Profile, Profile.user_id != DELETED_ID),
        carriers=count(Profile, Profile.role == Role.CARRIER),
        new_users=count(Profile, Profile.user_id != DELETED_ID, Profile.created_at > func.now() - timedelta(days=30)),
        blocked=count(Profile, Profile.blocked_at.is_not(None)),
        jib_waiting=count(CarrierProfile, func.coalesce(CarrierProfile.company_id_number, "") != "", CarrierProfile.company_verified.is_(False)),
        reports_open=count(Report, Report.status == ReportStatus.OPEN),
        requests=count(TransportRequest),
        requests_open=count(TransportRequest, TransportRequest.status.in_(OPEN)),
        offers=count(Offer, Offer.status != OfferStatus.WITHDRAWN),
        jobs_done=len(done),
        jobs_upcoming=len(upcoming),
        done_km=sum(o.price_km for o in done),
        upcoming_km=sum(o.price_km for o in upcoming),
        avg_job_km=round(sum(o.price_km for o in jobs) / len(jobs)) if jobs else None,
        months=list(months.values()),
    )


@router.get("/jobs", response_model=list[AdminJob])
def jobs(_: Admin, db: Session = Depends(get_db), q: str = ""):
    """Every request, newest first, with the agreed carrier and price once there is one."""
    expire_overdue(db)
    query = (
        select(TransportRequest, auth_user.c.name, auth_user.c.email)
        .join(auth_user, auth_user.c.id == TransportRequest.customer_id)
        .order_by(TransportRequest.created_at.desc(), TransportRequest.id.desc())
        .limit(300)
    )
    if q.strip():
        like = f"%{q.strip().lower()}%"
        columns = (TransportRequest.cargo, TransportRequest.pickup_city, TransportRequest.dropoff_city, auth_user.c.name, auth_user.c.email)
        query = query.where(or_(*(func.lower(c).like(like) for c in columns)))
    rows = db.execute(query).all()
    ids = [r.id for r, _, _ in rows]
    offers = dict(
        db.execute(
            select(Offer.request_id, func.count())
            .where(Offer.request_id.in_(ids), Offer.status != OfferStatus.WITHDRAWN)
            .group_by(Offer.request_id)
        ).all()
    )
    agreed = {
        o.request_id: o
        for o in db.scalars(
            select(Offer).options(selectinload(Offer.carrier)).where(Offer.request_id.in_(ids), Offer.status == OfferStatus.ACCEPTED)
        )
    }
    result = []
    for r, name, email in rows:
        offer = agreed.get(r.id)
        result.append(
            AdminJob(
                id=r.id,
                category=r.category,
                cargo=r.cargo,
                pickup_city=r.pickup_city,
                dropoff_city=r.dropoff_city,
                transport_date=r.transport_date,
                transport_date_to=r.transport_date_to,
                status=r.status,
                created_at=r.created_at,
                private=r.target_carrier_id is not None,
                customer_name=name,
                customer_email=email,
                offers=offers.get(r.id, 0),
                carrier_id=offer.carrier_id if offer else None,
                carrier_name=(offer.carrier.display_name or "Prevoznik") if offer else None,
                price_km=offer.price_km if offer else None,
                agreed_date=offer.agreed_date if offer else None,
            )
        )
    return result


def report_rows(db: Session, *where) -> list[AdminReport]:
    """Reports with both people, the open ones first."""
    rows = db.scalars(
        select(Report)
        .options(selectinload(Report.request))
        .where(*where)
        .order_by((Report.status != ReportStatus.OPEN), Report.created_at.desc())
        .limit(300)
    ).all()
    people = auth_users(db, [uid for r in rows for uid in (r.reporter_id, r.subject_id)])
    subjects = {p.user_id: p for p in db.scalars(select(Profile).where(Profile.user_id.in_([r.subject_id for r in rows])))}
    totals = dict(db.execute(select(Report.subject_id, func.count()).group_by(Report.subject_id)).all())

    def person(user_id: str) -> ReportPerson:
        user = people.get(user_id)
        return ReportPerson(user_id=user_id, name=(user and user.name) or "Bez imena", email=user.email if user else None)

    return [
        AdminReport(
            id=r.id,
            reporter=person(r.reporter_id),
            subject=person(r.subject_id),
            subject_blocked=subjects[r.subject_id].blocked_at is not None,
            subject_is_carrier=subjects[r.subject_id].role == Role.CARRIER,
            subject_reports=totals[r.subject_id],
            reason=r.reason,
            details=r.details,
            status=r.status,
            created_at=r.created_at,
            closed_at=r.closed_at,
            source="conversation" if r.offer_id else "request" if r.request_id else "profile",
            route=f"{r.request.pickup_city} → {r.request.dropoff_city}" if r.request else None,
        )
        for r in rows
    ]


@router.get("/reports", response_model=list[AdminReport])
def reports(_: Admin, db: Session = Depends(get_db)):
    return report_rows(db)


@router.post("/reports/{report_id}/close", response_model=AdminReport)
def close_report(report_id: int, data: ReportClose, _: Admin, db: Session = Depends(get_db)):
    """Mark a report resolved or dismissed. Blocking the person is a separate step."""
    report = db.get(Report, report_id, with_for_update=True)
    if report is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prijava ne postoji.")
    if data.status == ReportStatus.OPEN or report.status != ReportStatus.OPEN:
        raise HTTPException(status.HTTP_409_CONFLICT, "Prijava je već zatvorena.")
    report.status = data.status
    report.closed_at = datetime.now(timezone.utc)
    db.commit()
    return report_rows(db, Report.id == report_id)[0]
