"""The carrier's own empty drives, with the open requests that lie on the way."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app import limits
from app.auth import AuthUser
from app.db import get_db
from app.matching import can_carry, detour_km
from app.i18n import T
from app.models import EmptyTrip, Offer
from app.routers.carrier import require_carrier
from app.routers.requests import still_open
from app.schemas import EmptyTripIn, EmptyTripOut, OnTheWayOut, RequestOut

router = APIRouter(prefix="/me/trips", tags=["trips"])

MAX_TRIPS = 5


def last_day():
    return func.coalesce(EmptyTrip.date_to, EmptyTrip.date_from)


@router.get("", response_model=list[EmptyTripOut])
def my_trips(user: AuthUser, db: Session = Depends(get_db)):
    """Drives that are not over yet, soonest first; under each the requests with the smallest detour first."""
    carrier = require_carrier(user, db)
    trips = db.scalars(select(EmptyTrip).where(EmptyTrip.carrier_id == user.id, last_day() >= date.today()).order_by(EmptyTrip.date_from, EmptyTrip.id)).all()
    if not trips:
        return []
    offered = dict(db.execute(select(Offer.request_id, Offer.status).where(Offer.carrier_id == user.id)).all())
    requests = [r for r in db.scalars(still_open(user.id).limit(500)) if r.customer_id != user.id and can_carry(carrier, r)]
    out = []
    for trip in trips:
        rides = [
            OnTheWayOut(**RequestOut.model_validate(r).model_dump(), detour_km=round(km), my_offer_status=offered.get(r.id))
            for r in requests
            if (km := detour_km(trip, r)) is not None
        ]
        fields = {name: getattr(trip, name) for name in ("id", "from_city", "to_city", "date_from", "date_to")}
        out.append(EmptyTripOut(**fields, rides=sorted(rides, key=lambda r: (not r.urgent, r.detour_km))))
    return out


@router.post("", status_code=status.HTTP_201_CREATED)
def add_trip(data: EmptyTripIn, user: AuthUser, db: Session = Depends(get_db)) -> dict[str, int]:
    require_carrier(user, db)
    limits.check(db, user.id, "trip")
    db.execute(delete(EmptyTrip).where(EmptyTrip.carrier_id == user.id, last_day() < date.today()))
    if db.scalar(select(func.count()).select_from(EmptyTrip).where(EmptyTrip.carrier_id == user.id)) >= MAX_TRIPS:
        raise HTTPException(status.HTTP_409_CONFLICT, T("Možeš imati najviše {n} najavljenih vožnji. Obriši neku pa dodaj novu.", n=MAX_TRIPS))
    trip = EmptyTrip(carrier_id=user.id, **data.model_dump())
    db.add(trip)
    db.commit()
    return {"id": trip.id}


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(trip_id: int, user: AuthUser, db: Session = Depends(get_db)):
    trip = db.get(EmptyTrip, trip_id)
    # Someone else's drive looks the same as a missing one
    if trip is None or trip.carrier_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vožnja nije pronađena.")
    db.delete(trip)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
