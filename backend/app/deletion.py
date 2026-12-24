"""Deleting an account for good.

Everything personal goes: profile, vehicles, open requests and offers, what they wrote. Agreed jobs also
belong to the other side (their history, earnings and ratings), so those stay, moved to one shared
"deleted user" row and stripped of the description, photos and comments.
"""

from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import delete, func, or_, select, text, update
from sqlalchemy.orm import Session, selectinload

from app.chat import system_message
from app.i18n import T
from app.models import CarrierProfile, Message, MessageKind, Offer, OfferStatus, Profile, Report, ReportMessage, RequestStatus, Review, TransportRequest, Vehicle
from app.notify import notify
from app.routers.admin import is_admin
from app.routers.analytics import job_day
from app.routers.offers import refresh_request_status
from app.routers.requests import OPEN
from app.schemas import DELETED_CARGO, DeletedFiles
from app.users import DELETED_ID


def ensure_deleted_user(db: Session) -> None:
    """The row finished jobs of deleted accounts move to. It has no password or sign-in of any kind."""
    db.execute(
        text(
            'INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") '
            "VALUES (:id, 'Obrisan korisnik', 'obrisan@logistix.invalid', false, now(), now()) ON CONFLICT DO NOTHING"
        ),
        {"id": DELETED_ID},
    )
    db.execute(text("INSERT INTO profiles (user_id, role) VALUES (:id, 'customer') ON CONFLICT DO NOTHING"), {"id": DELETED_ID})
    db.execute(
        text("INSERT INTO carrier_profiles (user_id, type, display_name) VALUES (:id, 'individual', 'Obrisan prevoznik') ON CONFLICT DO NOTHING"),
        {"id": DELETED_ID},
    )


def my_jobs(db: Session, user_id: str) -> list[Offer]:
    """Agreed jobs, on either side."""
    query = (
        select(Offer)
        .join(Offer.request)
        .options(selectinload(Offer.request))
        .where(Offer.status == OfferStatus.ACCEPTED, or_(Offer.carrier_id == user_id, TransportRequest.customer_id == user_id))
    )
    return list(db.scalars(query))


def waiting_until(jobs: list[Offer]) -> date | None:
    """The last agreed day that is not over yet: until then someone counts on this person."""
    return max((day for o in jobs if (day := job_day(o)) >= date.today()), default=None)


def delete_account(db: Session, user_id: str) -> DeletedFiles:
    """Returns the uploaded images that belonged to the account, for the web app to remove."""
    profile = db.get(Profile, user_id, with_for_update=True)
    if profile is None:  # Never picked a role, or an earlier try got this far
        return DeletedFiles(vehicles=[], requests=[], reports=[])
    if is_admin(db, profile):
        raise HTTPException(status.HTTP_409_CONFLICT, "Administratorski nalog se ne može obrisati.")

    mine = TransportRequest.customer_id == user_id
    offered = TransportRequest.id.in_(select(Offer.request_id).where(Offer.carrier_id == user_id))
    private = TransportRequest.target_carrier_id == user_id
    # Locked: an agreement confirmed at the same moment waits, and then finds the offer gone
    requests = db.scalars(select(TransportRequest).where(or_(mine, offered, private)).with_for_update().execution_options(populate_existing=True)).all()
    jobs = my_jobs(db, user_id)
    if day := waiting_until(jobs):
        raise HTTPException(status.HTTP_409_CONFLICT, T("Imaš dogovoren prevoz. Nalog možeš obrisati poslije {day}", day=day))

    files = DeletedFiles(
        vehicles=[v for v in db.scalars(select(Vehicle.image).where(Vehicle.carrier_id == user_id)) if v],
        requests=[photo for r in requests if r.customer_id == user_id for photo in r.photos],
        # Reports by and about the account go with it, and so does everything sent as evidence in them
        reports=[
            photo
            for photos in db.scalars(
                select(ReportMessage.photos).join(Report, Report.id == ReportMessage.report_id).where(or_(Report.reporter_id == user_id, Report.subject_id == user_id))
            )
            for photo in photos
        ],
    )

    still_open = [r for r in requests if r.status in OPEN]
    for request in still_open:
        route = f"{request.pickup_city} → {request.dropoff_city}"
        if request.customer_id == user_id:
            for carrier_id in db.scalars(select(Offer.carrier_id).where(Offer.request_id == request.id, Offer.status == OfferStatus.PENDING)):
                notify(db, carrier_id, "offer_rejected", "Zahtjev je otkazan", "/dashboard/ture", T("{route} više nije aktivan.", route=route))
        elif request.target_carrier_id == user_id:
            # Cancelled, because without its carrier a private request would turn public
            request.status = RequestStatus.CANCELLED
            notify(db, request.customer_id, "offer_rejected", "Prevoznik više nije na LogistiX-u", f"/dashboard/zahtjevi/{request.id}",
                   T("Zahtjev {route} bio je samo za njega, pa je zatvoren. Možeš objaviti novi.", route=route))

    # Finished jobs go to the "deleted user"; if the other side is deleted too, nobody needs them any more
    ensure_deleted_user(db)
    for job in jobs:
        as_customer = job.request.customer_id == user_id
        if (job.carrier_id if as_customer else job.request.customer_id) == DELETED_ID:
            db.delete(job.request)
        elif as_customer:
            job.request.customer_id = DELETED_ID
            job.request.cargo = DELETED_CARGO
            job.request.photos = []
            system_message(db, job.id, "Korisnik je obrisao nalog.", DELETED_ID)
        else:
            job.carrier_id = DELETED_ID
            job.vehicle_id = None
            job.message = None
            system_message(db, job.id, "Prevoznik je obrisao nalog.", DELETED_ID)
    db.flush()

    run = lambda statement: db.execute(statement.execution_options(synchronize_session=False))
    run(delete(Message).where(Message.sender_id == user_id, Message.kind == MessageKind.TEXT))
    run(delete(Offer).where(Offer.carrier_id == user_id))
    run(delete(TransportRequest).where(mine))
    # What is left hangs on the kept jobs
    run(update(Message).where(Message.sender_id == user_id).values(sender_id=DELETED_ID))
    run(update(Review).where(Review.author_id == user_id).values(author_id=DELETED_ID, comment=None))
    run(update(Review).where(Review.subject_id == user_id).values(subject_id=DELETED_ID))
    run(delete(CarrierProfile).where(CarrierProfile.user_id == user_id))
    run(delete(Profile).where(Profile.user_id == user_id))

    others = [r.id for r in still_open if r.customer_id != user_id]
    db.expire_all()
    for request in db.scalars(select(TransportRequest).where(TransportRequest.id.in_(others))):
        refresh_request_status(db, request)
    db.commit()
    return files
