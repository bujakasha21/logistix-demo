"""Tracking an agreed job: the carrier marks each step and, while driving, lets the phone send
where it is; the customer sees the steps on a timeline and the vehicle on the map.

Steps only go forward. Once delivered the location is cleared, so the customer never sees
where the carrier drives after the job.
"""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.chat import system_message
from app.db import get_db
from app.models import Offer, OfferStatus, TrackingEvent, TrackingStage
from app.notify import Mail, notify
from app.routers.offers import get_offer, offers_out
from app.schemas import LocationIn, OfferOut, StageIn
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
    if data.stage == TrackingStage.DELIVERED:
        offer.last_lat = offer.last_lng = offer.last_seen_at = None
    db.add(TrackingEvent(offer_id=offer.id, stage=data.stage))
    title, mail = STEPS[data.stage]
    system_message(db, offer.id, f"{title}.", user.id)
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
