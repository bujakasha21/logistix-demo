from datetime import date
from math import asin, cos, radians, sin, sqrt

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app import limits
from app.auth import AuthUser
from app.chat import system_message
from app.db import get_db
from app.models import CarrierProfile, Offer, OfferStatus, Profile, RequestStatus, Role, TransportRequest
from app.notify import notify
from app.schemas import MyRequestOut, NearbyRequestOut, RequestCreate, RequestOut

router = APIRouter(prefix="/requests", tags=["requests"])

# Statuses in which a request still takes offers and can be changed or cancelled
OPEN = (RequestStatus.OPEN, RequestStatus.HAS_OFFERS)


def last_day():
    return func.coalesce(TransportRequest.transport_date_to, TransportRequest.transport_date)


def expire_overdue(db: Session) -> None:
    """Requests nobody agreed on by their last day become expired; their waiting offers are rejected.

    Runs before the lists that show statuses, so no scheduled job is needed.
    """
    overdue = select(TransportRequest.id).where(TransportRequest.status.in_(OPEN), last_day() < date.today())
    db.execute(
        update(Offer)
        .where(Offer.request_id.in_(overdue), Offer.status == OfferStatus.PENDING)
        .values(status=OfferStatus.REJECTED)
        .execution_options(synchronize_session="fetch")
    )
    db.execute(
        update(TransportRequest)
        .where(TransportRequest.id.in_(overdue))
        .values(status=RequestStatus.EXPIRED)
        .execution_options(synchronize_session="fetch")
    )
    db.commit()


def own_request(db: Session, request_id: int, user_id: str) -> TransportRequest:
    """The customer's own request, locked until commit (an accept on it at the same moment waits)."""
    request = db.get(TransportRequest, request_id, with_for_update=True, populate_existing=True)
    if request is None or request.customer_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zahtjev ne postoji.")
    return request


def require_customer(user: AuthUser, db: Session) -> Profile:
    profile = db.get(Profile, user.id)
    if profile is None or profile.role != Role.CUSTOMER:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo korisnici mogu objavljivati zahtjeve.")
    return profile


@router.get("/mine", response_model=list[MyRequestOut])
def my_requests(user: AuthUser, db: Session = Depends(get_db)):
    expire_overdue(db)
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


def visible_to(viewer_id: str):
    """Public requests, plus private ones sent to this carrier."""
    return or_(TransportRequest.target_carrier_id.is_(None), TransportRequest.target_carrier_id == viewer_id)


def still_open(viewer_id: str):
    """Open requests that can still happen and that this viewer may see."""
    return (
        select(TransportRequest)
        .where(TransportRequest.status.in_(OPEN), last_day() >= date.today(), visible_to(viewer_id))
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
    return db.scalars(still_open(user.id).limit(min(limit, 100))).all()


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
    for request in db.scalars(still_open(user.id).limit(500)):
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
    if data.target_carrier_id is not None:
        target = db.get(CarrierProfile, data.target_carrier_id)
        owner = db.get(Profile, data.target_carrier_id)
        if target is None or target.setup_step < 4 or owner is None or owner.role != Role.CARRIER or owner.blocked_at is not None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Prevoznik ne postoji.")
    limits.check(db, user.id, "request")
    request = TransportRequest(customer_id=user.id, **data.model_dump())
    db.add(request)
    db.flush()
    if request.target_carrier_id:
        notify(db, request.target_carrier_id, "private_request", "Novi zahtjev samo za tebe", f"/dashboard/ture/{request.id}",
               f"{request.pickup_city} → {request.dropoff_city}: korisnik traži tvoju cijenu.")
    db.commit()
    db.refresh(request)
    return request


@router.patch("/{request_id}", response_model=RequestOut)
def edit_request(request_id: int, data: RequestCreate, user: AuthUser, db: Session = Depends(get_db)):
    """Change a request while no carrier has priced it; after that the description stays as offered on."""
    request = own_request(db, request_id, user.id)
    if request.status != RequestStatus.OPEN:
        raise HTTPException(status.HTTP_409_CONFLICT, "Zahtjev sa ponudama se ne može mijenjati. Otkaži ga i objavi novi.")
    for field, value in data.model_dump(exclude={"target_carrier_id"}).items():
        setattr(request, field, value)
    db.commit()
    return request


@router.post("/{request_id}/cancel", response_model=RequestOut)
def cancel_request(request_id: int, user: AuthUser, db: Session = Depends(get_db)):
    """Cancel before agreeing on a carrier; waiting offers are rejected."""
    request = own_request(db, request_id, user.id)
    if request.status not in OPEN:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ovaj zahtjev se više ne može otkazati.")
    request.status = RequestStatus.CANCELLED
    for offer_id, carrier_id in db.execute(select(Offer.id, Offer.carrier_id).where(Offer.request_id == request.id, Offer.status == OfferStatus.PENDING)):
        system_message(db, offer_id, "Korisnik je otkazao zahtjev.", user.id)
        notify(db, carrier_id, "offer_rejected", "Zahtjev je otkazan", f"/dashboard/ture/{request.id}",
               f"Korisnik je otkazao {request.pickup_city} → {request.dropoff_city}.")
    db.execute(
        update(Offer)
        .where(Offer.request_id == request.id, Offer.status == OfferStatus.PENDING)
        .values(status=OfferStatus.REJECTED)
        .execution_options(synchronize_session="fetch")
    )
    db.commit()
    return request
