from datetime import date
from math import asin, cos, radians, sin, sqrt

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, Offer, OfferStatus, Profile, RequestStatus, Role, TransportRequest
from app.schemas import MyRequestOut, NearbyRequestOut, RequestCreate, RequestOut

router = APIRouter(prefix="/requests", tags=["requests"])


def require_customer(user: AuthUser, db: Session) -> Profile:
    profile = db.get(Profile, user.id)
    if profile is None or profile.role != Role.CUSTOMER:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo korisnici mogu objavljivati zahtjeve.")
    return profile


@router.get("/mine", response_model=list[MyRequestOut])
def my_requests(user: AuthUser, db: Session = Depends(get_db)):
    pending = (
        select(func.count())
        .where(Offer.request_id == TransportRequest.id, Offer.status == OfferStatus.PENDING)
        .scalar_subquery()
    )
    query = (
        select(TransportRequest, pending)
        .where(TransportRequest.customer_id == user.id)
        .order_by(TransportRequest.created_at.desc())
    )
    return [
        MyRequestOut(**RequestOut.model_validate(request).model_dump(), pending_offers=count)
        for request, count in db.execute(query)
    ]


def still_open():
    """Open requests that can still happen."""
    return (
        select(TransportRequest)
        .where(
            TransportRequest.status.in_([RequestStatus.OPEN, RequestStatus.HAS_OFFERS]),
            func.coalesce(TransportRequest.transport_date_to, TransportRequest.transport_date) >= date.today(),
        )
        .order_by(TransportRequest.transport_date)
    )


def distance_km(lat1, lng1, lat2, lng2) -> float:
    """Great-circle (haversine) distance."""
    lat1, lng1, lat2, lng2 = map(lambda v: radians(float(v)), (lat1, lng1, lat2, lng2))
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(a))


@router.get("/open", response_model=list[RequestOut])
def open_requests(user: AuthUser, db: Session = Depends(get_db), limit: int = 50):
    """Every open request. No customer details: contact comes with an accepted offer."""
    return db.scalars(still_open().limit(min(limit, 100))).all()


@router.get("/nearby", response_model=list[NearbyRequestOut])
def nearby_requests(user: AuthUser, db: Session = Depends(get_db)):
    """Open requests whose pickup or drop-off lies inside the carrier's radius, nearest first."""
    carrier = db.get(CarrierProfile, user.id)
    if carrier is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo prevoznici vide ture u svom području.")
    if carrier.base_lat is None or carrier.base_lng is None or not carrier.radius_km:
        return []

    offered = dict(db.execute(select(Offer.request_id, Offer.status).where(Offer.carrier_id == user.id)).all())
    found = []
    for request in db.scalars(still_open().limit(500)):
        ends = [(request.pickup_lat, request.pickup_lng), (request.dropoff_lat, request.dropoff_lng)]
        distances = [distance_km(carrier.base_lat, carrier.base_lng, lat, lng) for lat, lng in ends if lat is not None and lng is not None]
        if distances and min(distances) <= carrier.radius_km:
            found.append(
                NearbyRequestOut(
                    **RequestOut.model_validate(request).model_dump(),
                    distance_km=round(min(distances)),
                    my_offer_status=offered.get(request.id),
                )
            )
    return sorted(found, key=lambda r: r.distance_km)


@router.post("", response_model=RequestOut, status_code=status.HTTP_201_CREATED)
def create_request(data: RequestCreate, user: AuthUser, db: Session = Depends(get_db)):
    require_customer(user, db)
    request = TransportRequest(customer_id=user.id, **data.model_dump())
    db.add(request)
    db.commit()
    db.refresh(request)
    return request
