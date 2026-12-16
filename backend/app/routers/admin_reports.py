"""Admin: reports, with everything needed to tell whether one is true."""

from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app import report_chat
from app.db import get_db
from app.models import Message, MessageKind, Offer, OfferStatus, Profile, Report, ReportStatus, RequestStatus, Role, TransportRequest
from app.notify import notify
from app.ratings import rating_stats
from app.report_chat import last_messages
from app.routers.admin import Admin, auth_user
from app.schemas import (
    AdminReport,
    AdminReportDetail,
    AdminReportMessageIn,
    ReportClose,
    ReportedMessage,
    ReportFacts,
    ReportMessageOut,
    ReportPerson,
)
from app.users import auth_users

router = APIRouter(prefix="/admin", tags=["admin"])


def report_rows(db: Session, *where) -> list[AdminReport]:
    """Reports with both people: the open ones first, and among them those that wait for the admin's answer."""
    rows = db.scalars(
        select(Report)
        .options(selectinload(Report.request))
        .where(*where)
        .order_by((Report.status != ReportStatus.OPEN), Report.created_at.desc())
        .limit(300)
    ).all()
    last = last_messages(db, [r.id for r in rows])
    people = auth_users(db, [uid for r in rows for uid in (r.reporter_id, r.subject_id)])
    subjects = {p.user_id: p for p in db.scalars(select(Profile).where(Profile.user_id.in_([r.subject_id for r in rows])))}
    totals = dict(db.execute(select(Report.subject_id, func.count()).group_by(Report.subject_id)).all())

    def person(user_id: str) -> ReportPerson:
        user = people.get(user_id)
        return ReportPerson(user_id=user_id, name=(user and user.name) or "Bez imena", email=user.email if user else None)

    result = [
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
            to_answer=r.status == ReportStatus.OPEN
            and any((m := last.get((r.id, person_id))) is not None and not m.from_admin for person_id in (r.reporter_id, r.subject_id)),
        )
        for r in rows
    ]
    # Stable, so the order from the query holds inside both halves
    return sorted(result, key=lambda r: not r.to_answer)


@router.get("/reports", response_model=list[AdminReport])
def reports(_: Admin, db: Session = Depends(get_db)):
    return report_rows(db)


def get_report(db: Session, report_id: int, lock: bool = False) -> Report:
    report = db.get(Report, report_id, with_for_update=lock)
    if report is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prijava ne postoji.")
    return report


def facts(db: Session, user_id: str) -> ReportFacts:
    count = lambda what, *where: db.scalar(select(func.count(what)).where(*where)) or 0
    profile = db.get(Profile, user_id)
    average, ratings = rating_stats(db, [user_id]).get(user_id, (None, 0))
    # The last 8 digits: 065 123 456 and +387 65 123 456 are one number
    digits = lambda phone: func.right(func.regexp_replace(phone, r"\D", "", "g"), 8)
    return ReportFacts(
        role=profile.role,
        is_admin=profile.is_admin,
        blocked=profile.blocked_at is not None,
        member_since=profile.created_at,
        email_verified=bool(db.scalar(select(auth_user.c.emailVerified).where(auth_user.c.id == user_id))),
        has_phone=bool(profile.phone),
        phone_shared_with=count(Profile.user_id, Profile.user_id != user_id, digits(Profile.phone) == digits(profile.phone)) if profile.phone else 0,
        company_verified=bool(profile.carrier and profile.carrier.company_verified),
        completed_jobs=db.scalar(
            select(func.count(Offer.id))
            .join(Offer.request)
            .where(or_(Offer.carrier_id == user_id, TransportRequest.customer_id == user_id), Offer.status == OfferStatus.ACCEPTED, Offer.agreed_date < date.today())
        ) or 0,
        cancelled_requests=count(TransportRequest.id, TransportRequest.customer_id == user_id, TransportRequest.status == RequestStatus.CANCELLED),
        rating_average=average,
        rating_count=ratings,
        reported_by=count(Report.reporter_id.distinct(), Report.subject_id == user_id),
        reports_sent=count(Report.id, Report.reporter_id == user_id),
        reports_sent_dismissed=count(Report.id, Report.reporter_id == user_id, Report.status == ReportStatus.DISMISSED),
    )


def conversation(db: Session, report: Report) -> list[ReportedMessage]:
    """Only the conversation the report was sent from; the admin cannot open any other."""
    if report.offer_id is None:
        return []
    people = {report.reporter_id: "reporter", report.subject_id: "subject"}
    rows = db.scalars(select(Message).where(Message.offer_id == report.offer_id).order_by(Message.created_at, Message.id))
    return [
        ReportedMessage(
            id=m.id,
            author=None if m.kind == MessageKind.SYSTEM else people.get(m.sender_id),
            kind=m.kind,
            body=m.body,
            price_km=m.price_km,
            transport_date=m.transport_date,
            proposal_status=m.proposal_status,
            created_at=m.created_at,
        )
        for m in rows
    ]


@router.get("/reports/{report_id}", response_model=AdminReportDetail)
def report_detail(report_id: int, _: Admin, db: Session = Depends(get_db)):
    """One report with everything needed to decide: both conversations, what the app knows and what they wrote to each other."""
    report = get_report(db, report_id)
    offer = db.get(Offer, report.offer_id) if report.offer_id else None
    return AdminReportDetail(
        **report_rows(db, Report.id == report_id)[0].model_dump(),
        reporter_facts=facts(db, report.reporter_id),
        subject_facts=facts(db, report.subject_id),
        reporter_messages=report_chat.messages(db, report.id, report.reporter_id),
        subject_messages=report_chat.messages(db, report.id, report.subject_id),
        conversation=conversation(db, report),
        agreed_km=offer.price_km if offer and offer.agreed_date else None,
        agreed_date=offer.agreed_date if offer else None,
    )


@router.post("/reports/{report_id}/messages", response_model=ReportMessageOut, status_code=status.HTTP_201_CREATED)
def write_about_report(report_id: int, data: AdminReportMessageIn, admin: Admin, db: Session = Depends(get_db)):
    """Ask one of the two people something. The reported person learns that the admin wrote, not who reported them."""
    report = get_report(db, report_id, lock=True)
    person_id = report.reporter_id if data.to == "reporter" else report.subject_id
    if person_id == admin.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ne možeš pisati sebi.")
    if db.get(Profile, person_id).blocked_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Nalog je blokiran, pa ne može odgovoriti.")
    message = report_chat.write(db, report, person_id, admin.id, data, from_admin=True)
    report_chat.notify_once(db, person_id, "report_message", "Administrator ti je pisao", f"/dashboard/prijave/{report.id}", "Otvori razgovor i odgovori. Možeš poslati i slike.")
    db.commit()
    return message


@router.post("/reports/{report_id}/close", response_model=AdminReport)
def close_report(report_id: int, data: ReportClose, _: Admin, db: Session = Depends(get_db)):
    """Mark a report resolved or dismissed. Blocking the person is a separate step."""
    report = get_report(db, report_id, lock=True)
    if data.status == ReportStatus.OPEN or report.status != ReportStatus.OPEN:
        raise HTTPException(status.HTTP_409_CONFLICT, "Prijava je već zatvorena.")
    report.status = data.status
    report.closed_at = datetime.now(timezone.utc)
    outcome = "Administrator je pregledao prijavu i riješio je." if data.status == ReportStatus.RESOLVED else "Administrator je pregledao prijavu i nije našao kršenje pravila."
    notify(db, report.reporter_id, "report_closed", "Tvoja prijava je zatvorena", f"/dashboard/prijave/{report.id}", outcome)
    db.commit()
    return report_rows(db, Report.id == report_id)[0]
