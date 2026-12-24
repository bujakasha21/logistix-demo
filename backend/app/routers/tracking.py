"""Tracking an agreed job: the carrier marks each step and, while driving, lets the phone send
where it is; the customer sees the steps on a timeline and the vehicle on the map.

Steps only go forward. Once delivered the location is cleared, so the customer never sees
where the carrier drives after the job.

When the vehicle stands still on the road the carrier says what happened and the customer hears
about it at once; it ends when the carrier drives on or marks the next step.
"""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app import limits
from app.auth import AuthUser
from app.chat import system_message
from app.db import get_db
from app.i18n import T
from app.models import Offer, OfferStatus, RoadProblem, TrackingEvent, TrackingStage
from app.notify import Mail, notify
from app.routers.offers import get_offer, offers_out
from app.schemas import LocationIn, OfferOut, ProblemIn, StageIn
from app.tracking import ON_ROAD

router = APIRouter(tags=["tracking"])

ORDER = list(TrackingStage)

# What the customer is told; the mail goes only for the two steps that matter most
STEPS = {
    TrackingStage.STARTED: ("Prevoznik je krenuo po robu", False),
    TrackingStage.LOADED: ("Roba je utovarena", True),
    TrackingStage.ON_THE_WAY: ("Roba je na putu", False),
    TrackingStage.DELIVERED: ("Roba je istovarena", True),
}

PROBLEMS = {
    RoadProblem.BREAKDOWN: "Kvar na vozilu",
    RoadProblem.TYRE: "Probušena guma",
    RoadProblem.ACCIDENT: "Saobraćajna nezgoda",
    RoadProblem.OTHER: "Zastoj na putu",
}


def own_job(db: Session, offer_id: int, carrier_id: str) -> Offer:
    offer = get_offer(db, offer_id)
    if offer.carrier_id != carrier_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ponuda ne postoji.")
    if offer.status != OfferStatus.ACCEPTED:
        raise HTTPException(status.HTTP_409_CONFLICT, "Praćenje počinje kad se dogovorite.")
    return offer


@router.post("/offers/{offer_id}/stage", response_model=OfferOut)
def mark_stage(offer_id: int, data: StageIn, user: AuthUser, db: Session = Depends(get_db)):
    offer = own_job(db, offer_id, user.id)
    done = ORDER.index(offer.stage) if offer.stage else -1
    if ORDER.index(data.stage) <= done:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ovaj korak je već označen.")
    offer.stage = data.stage
    # The next step means the vehicle got there
    offer.problem = offer.problem_note = offer.problem_at = None
    if data.stage == TrackingStage.DELIVERED:
        offer.last_lat = offer.last_lng = offer.last_seen_at = None
    db.add(TrackingEvent(offer_id=offer.id, stage=data.stage))
    title, mail = STEPS[data.stage]
    system_message(db, offer.id, T("{title}.", title=title), user.id)
    request = offer.request
    route = f"{request.pickup_city} → {request.dropoff_city}"
    notify(db, request.customer_id, "tracking", title, f"/dashboard/zahtjevi/{request.id}", f"{route}.",
           Mail(route=(request.pickup_city, request.dropoff_city), text="Otvori zahtjev da vidiš gdje je roba.") if mail else None)
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]


@router.post("/offers/{offer_id}/location", status_code=status.HTTP_204_NO_CONTENT)
def send_location(offer_id: int, data: LocationIn, user: AuthUser, db: Session = Depends(get_db)):
    """The carrier's phone, every half minute or so while the job page is open on the road."""
    offer = own_job(db, offer_id, user.id)
    if offer.stage not in ON_ROAD:
        raise HTTPException(status.HTTP_409_CONFLICT, "Lokacija se šalje samo dok je tura u toku.")
    offer.last_lat, offer.last_lng, offer.last_seen_at = data.lat, data.lng, datetime.now(UTC)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/offers/{offer_id}/problem", response_model=OfferOut)
def report_problem(offer_id: int, data: ProblemIn, user: AuthUser, db: Session = Depends(get_db)):
    """The vehicle stands still: the customer is told what happened, by mail too."""
    offer = own_job(db, offer_id, user.id)
    if offer.stage not in ON_ROAD:
        raise HTTPException(status.HTTP_409_CONFLICT, "Zastoj se prijavljuje samo dok je tura u toku.")
    if offer.problem:
        raise HTTPException(status.HTTP_409_CONFLICT, "Zastoj je već prijavljen.")
    limits.check(db, user.id, "problem")
    now = datetime.now(UTC)
    offer.problem, offer.problem_note, offer.problem_at = data.kind, (data.note or "").strip() or None, now
    if data.location:
        offer.last_lat, offer.last_lng, offer.last_seen_at = data.location.lat, data.location.lng, now
    title, note = PROBLEMS[data.kind], offer.problem_note
    system_message(db, offer.id, T("{title}, prevoz stoji. {note}", title=title, note=note) if note else T("{title}, prevoz stoji.", title=title), user.id)
    request = offer.request
    route = (request.pickup_city, request.dropoff_city)
    notify(db, request.customer_id, "problem", T("{title}: prevoz stoji", title=title), "/dashboard/pracenje", f"{' → '.join(route)}." + (f" {note}" if note else ""),
           Mail(route=route, text=note or "Prevoznik je prijavio zastoj na putu.", note="Javićemo ti kad prevoz nastavi."))
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]


@router.delete("/offers/{offer_id}/problem", response_model=OfferOut)
def end_problem(offer_id: int, user: AuthUser, db: Session = Depends(get_db)):
    offer = own_job(db, offer_id, user.id)
    if not offer.problem:
        raise HTTPException(status.HTTP_409_CONFLICT, "Nema prijavljenog zastoja.")
    offer.problem = offer.problem_note = offer.problem_at = None
    system_message(db, offer.id, "Prevoz se nastavlja.", user.id)
    request = offer.request
    route = (request.pickup_city, request.dropoff_city)
    notify(db, request.customer_id, "tracking", "Prevoz se nastavlja", "/dashboard/pracenje", f"{' → '.join(route)}.",
           Mail(route=route, text="Prevoznik je ponovo na putu."))
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]
