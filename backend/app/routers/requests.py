from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app import limits
from app.auth import AuthUser
from app.chat import days, system_message
from app.db import get_db
from app.matching import announce, distance_in_area, vehicles_fit
from app.i18n import T
from app.models import CarrierProfile, Offer, OfferStatus, Profile, RequestStatus, Role, TransportRequest
from app.notify import Mail, notify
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


@router.get("/open", response_model=list[RequestOut])
def open_requests(user: AuthUser, db: Session = Depends(get_db), limit: int = 50):
    """Every open request. No customer details: contact comes with an accepted offer."""
    return db.scalars(still_open(user.id).limit(min(limit, 100))).all()


@router.get("/nearby", response_model=list[NearbyRequestOut])
def nearby_requests(user: AuthUser, db: Session = Depends(get_db)):
    """Open requests in the carrier's radius that their vehicles can take: urgent ones first, then nearest."""
    carrier = db.get(CarrierProfile, user.id)
    if carrier is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo prevoznici vide ture u svom području.")

    offered = dict(db.execute(select(Offer.request_id, Offer.status).where(Offer.carrier_id == user.id)).all())
    found = []
    for request in db.scalars(still_open(user.id).limit(500)):
        distance = distance_in_area(carrier, request)
        if distance is not None and vehicles_fit(carrier, request):
            found.append(
                NearbyRequestOut(
                    **RequestOut.model_validate(request).model_dump(),
                    distance_km=round(distance),
                    my_offer_status=offered.get(request.id),
                )
            )
    return sorted(found, key=lambda r: (not r.urgent, r.distance_km))



def auction_end(data: RequestCreate) -> datetime | None:
    # A private request goes to one carrier, there is nobody to bid against
    if not data.auction_hours or data.target_carrier_id:
        return None
    return datetime.now(UTC) + timedelta(hours=data.auction_hours)

@router.post("", response_model=RequestOut, status_code=status.HTTP_201_CREATED)
def create_request(data: RequestCreate, user: AuthUser, db: Session = Depends(get_db)):
    require_customer(user, db)
    if data.target_carrier_id is not None:
        target = db.get(CarrierProfile, data.target_carrier_id)
        owner = db.get(Profile, data.target_carrier_id)
        if target is None or target.setup_step < 4 or owner is None or owner.role != Role.CARRIER or owner.blocked_at is not None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Prevoznik ne postoji.")
    limits.check(db, user.id, "request")
    request = TransportRequest(customer_id=user.id, **data.model_dump(exclude={"auction_hours"}), auction_ends_at=auction_end(data))
    db.add(request)
    db.flush()
    if request.target_carrier_id:
        notify(db, request.target_carrier_id, "private_request", "Novi zahtjev samo za tebe", f"/dashboard/ture/{request.id}",
               T("{route}: korisnik traži tvoju cijenu.", route=f"{request.pickup_city} → {request.dropoff_city}"),
               Mail(route=(request.pickup_city, request.dropoff_city), facts=[("Kada", days(request))], text="Korisnik je izabrao baš tebe i čeka tvoju cijenu. Ovaj zahtjev ne vidi nijedan drugi prevoznik."))
    else:
        announce(db, request)
    db.commit()
    db.refresh(request)
    return request


@router.patch("/{request_id}", response_model=RequestOut)
def edit_request(request_id: int, data: RequestCreate, user: AuthUser, db: Session = Depends(get_db)):
    """Change a request while no carrier has priced it; after that the description stays as offered on."""
    request = own_request(db, request_id, user.id)
    if request.status != RequestStatus.OPEN:
        raise HTTPException(status.HTTP_409_CONFLICT, "Zahtjev sa ponudama se ne može mijenjati. Otkaži ga i objavi novi.")
    for field, value in data.model_dump(exclude={"target_carrier_id", "auction_hours"}).items():
        setattr(request, field, value)
    # No offers yet, so the auction can start again from now
    request.auction_ends_at = auction_end(data)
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
               T("Korisnik je otkazao {route}.", route=f"{request.pickup_city} → {request.dropoff_city}"))
    db.execute(
        update(Offer)
        .where(Offer.request_id == request.id, Offer.status == OfferStatus.PENDING)
        .values(status=OfferStatus.REJECTED)
        .execution_options(synchronize_session="fetch")
    )
    db.commit()
    return request
