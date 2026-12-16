"""Reporting another user to the admin, and the user's side of the conversation about it.

The reported person is never told who reported them. They hear of it only if the admin writes to them."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import any_, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import limits, report_chat
from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, Profile, Report, ReportMessage, ReportStatus
from app.routers.admin import is_admin
from app.routers.messages import is_customer, own_offer
from app.routers.offers import visible_request
from app.schemas import MyReport, MyReportThread, ReportCreated, ReportIn, ReportMessageIn, ReportMessageOut
from app.users import auth_users, first_name

router = APIRouter(tags=["reports"])

ALREADY = "Ovog korisnika si već prijavio. Administrator će pogledati prijavu."


def number(value: str) -> int:
    # Up to 9 digits: more does not fit the id column
    if not (value.isascii() and value.isdigit() and len(value) <= 9):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ne postoji.")
    return int(value)


@router.post("/reports", response_model=ReportCreated, status_code=status.HTTP_201_CREATED)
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
    report = Report(
        reporter_id=user.id,
        subject_id=subject_id,
        request_id=request_id,
        offer_id=offer_id,
        reason=data.reason,
        details=data.details.strip(),
    )
    db.add(report)
    try:
        db.flush()  # The id, for the links
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, ALREADY) from None
    tell_admins(db, report, "report", "Nova prijava korisnika", "Pogledaj je u administraciji.")
    db.commit()
    return ReportCreated(id=report.id)


def tell_admins(db: Session, report: Report, kind: str, title: str, body: str) -> None:
    """No details in `body`: a notification also goes out as a mail."""
    for admin in db.scalars(select(Profile).where(Profile.is_admin)).all():
        if is_admin(db, admin):
            report_chat.notify_once(db, admin.user_id, kind, title, f"/dashboard/admin/prijave/{report.id}", body)


def my_report(db: Session, report_id: int, user_id: str, lock: bool = False) -> Report:
    """One the user sent, or one about them that the admin has written to them about."""
    report = db.get(Report, report_id, with_for_update=lock)
    if report is not None:
        if report.reporter_id == user_id:
            return report
        if report.subject_id == user_id and report_chat.messages(db, report.id, user_id):
            return report
    raise HTTPException(status.HTTP_404_NOT_FOUND, "Prijava ne postoji.")


def reports_out(db: Session, reports: list[Report], user_id: str) -> list[MyReport]:
    last = report_chat.last_messages(db, [r.id for r in reports])
    people = auth_users(db, [r.subject_id for r in reports])
    carriers = dict(db.execute(select(CarrierProfile.user_id, CarrierProfile.display_name).where(CarrierProfile.user_id.in_(people))).all())
    result = []
    for r in reports:
        mine = r.reporter_id == user_id
        message = last.get((r.id, user_id))
        result.append(
            MyReport(
                id=r.id,
                about_me=not mine,
                subject_name=(carriers.get(r.subject_id) or first_name(people[r.subject_id])) if mine else None,
                reason=r.reason if mine else None,
                details=r.details if mine else None,
                status=r.status if mine or r.status == ReportStatus.OPEN else ReportStatus.RESOLVED,
                created_at=r.created_at if mine else message.created_at,
                to_answer=r.status == ReportStatus.OPEN and message is not None and message.from_admin,
            )
        )
    return result


@router.get("/me/reports", response_model=list[MyReport])
def my_reports(user: AuthUser, db: Session = Depends(get_db)):
    """Reports the user sent and the admin's questions to them, those that wait for an answer first."""
    asked = select(ReportMessage.report_id).where(ReportMessage.person_id == user.id)
    query = select(Report).where(or_(Report.reporter_id == user.id, Report.id.in_(asked))).order_by(Report.created_at.desc(), Report.id.desc()).limit(100)
    return sorted(reports_out(db, list(db.scalars(query)), user.id), key=lambda r: not r.to_answer)


@router.get("/me/reports/{report_id}", response_model=MyReportThread)
def my_report_thread(report_id: int, user: AuthUser, db: Session = Depends(get_db)):
    report = my_report(db, report_id, user.id)
    return MyReportThread(**reports_out(db, [report], user.id)[0].model_dump(), messages=report_chat.messages(db, report.id, user.id))


@router.post("/me/reports/{report_id}/messages", response_model=ReportMessageOut, status_code=status.HTTP_201_CREATED)
def write_to_admin(report_id: int, data: ReportMessageIn, user: AuthUser, db: Session = Depends(get_db)):
    """Answer the admin, or add to one's own report without being asked."""
    report = my_report(db, report_id, user.id, lock=True)
    limits.check(db, user.id, "report_message")
    message = report_chat.write(db, report, user.id, user.id, data, from_admin=False)
    tell_admins(db, report, "report_message", "Novi odgovor na prijavu", "Pogledaj ga u administraciji.")
    db.commit()
    return message


@router.get("/report-photos/{file}", status_code=status.HTTP_204_NO_CONTENT)
def may_see_photo(file: str, user: AuthUser, db: Session = Depends(get_db)):
    """The web app asks before it serves evidence: only the admin and the person whose conversation it is in."""
    owners = db.scalars(select(ReportMessage.person_id).where(any_(ReportMessage.photos) == f"/api/report-photos/{file}")).all()
    if not owners or (user.id not in owners and not is_admin(db, db.get(Profile, user.id))):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ne postoji.")
