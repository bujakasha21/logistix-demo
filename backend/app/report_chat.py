"""The admin's conversations about a report: one with the person who sent it, one with the person it is about."""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app.models import Notification, Report, ReportMessage, ReportStatus
from app.notify import notify
from app.schemas import ReportMessageIn


def messages(db: Session, report_id: int, person_id: str) -> list[ReportMessage]:
    query = select(ReportMessage).where(ReportMessage.report_id == report_id, ReportMessage.person_id == person_id)
    return list(db.scalars(query.order_by(ReportMessage.created_at, ReportMessage.id)))


def last_messages(db: Session, report_ids: list[int]) -> dict[tuple[int, str], ReportMessage]:
    """(report, person) -> the newest message of that conversation; conversations that never started are left out."""
    rows = db.scalars(
        select(ReportMessage)
        .where(ReportMessage.report_id.in_(report_ids))
        .ext(distinct_on(ReportMessage.report_id, ReportMessage.person_id))
        .order_by(ReportMessage.report_id, ReportMessage.person_id, ReportMessage.created_at.desc(), ReportMessage.id.desc())
    )
    return {(m.report_id, m.person_id): m for m in rows}


def write(db: Session, report: Report, person_id: str, sender_id: str, data: ReportMessageIn, from_admin: bool) -> ReportMessage:
    if report.status != ReportStatus.OPEN:
        raise HTTPException(status.HTTP_409_CONFLICT, "Prijava je zatvorena.")
    # Only the sender's own uploads: a message must not open someone else's photo to the person reading it
    if any(not url.startswith(f"/api/report-photos/{sender_id}-") for url in data.photos):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Slika nije tvoja.")
    message = ReportMessage(report_id=report.id, person_id=person_id, from_admin=from_admin, body=data.body, photos=data.photos)
    db.add(message)
    return message


def notify_once(db: Session, user_id: str, kind: str, title: str, link: str, body: str) -> None:
    """Several messages in a row make one line and one mail, until the person has seen it."""
    waiting = select(Notification.id).where(
        Notification.user_id == user_id, Notification.kind == kind, Notification.link == link, Notification.read_at.is_(None)
    )
    if db.scalar(waiting.limit(1)) is None:
        notify(db, user_id, kind, title, link, body)
