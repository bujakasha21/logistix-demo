"""Offers: a carrier sends a price for a request, the customer rejects it or agrees on it.

Flow: open request -> carrier sends an offer (request: has_offers) -> both sides talk and
confirm one proposal of price and day (see messages.py; request: agreed, other offers rejected)
-> both sides see each other's contact.
"""

from datetime import UTC, date, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app import limits
from app.auth import AuthUser
from app.chat import system_message
from app.ratings import rating_stats
from app.db import get_db
from app.i18n import T
from app.models import CarrierProfile, Message, Offer, OfferStatus, Profile, RequestStatus, Role, TransportRequest, Vehicle
from app.matching import distance_km
from app.routers.requests import OPEN, expire_overdue
from app.schemas import Contact, LowerIn, OfferCarrier, OfferIn, OfferOut, RequestDetail, RequestOut, VehicleOut
from app.notify import Mail, notify
from app.tracking import tracking_of
from app.users import DELETED_ID, auth_users, first_name

router = APIRouter(tags=["offers"])

def is_still_open(request: TransportRequest) -> bool:
    return request.status in OPEN and (request.transport_date_to or request.transport_date) >= date.today()


def pending_count(db: Session, request_id: int) -> int:
    query = select(func.count()).select_from(Offer).where(Offer.request_id == request_id, Offer.status == OfferStatus.PENDING)
    return db.scalar(query) or 0


def lowest_price(db: Session, request_id: int, besides: str | None = None) -> Offer | None:
    """The cheapest pending offer on a request (optionally leaving one carrier out)."""
    query = select(Offer).where(Offer.request_id == request_id, Offer.status == OfferStatus.PENDING)
    if besides:
        query = query.where(Offer.carrier_id != besides)
    return db.scalar(query.order_by(Offer.price_km, Offer.created_at).limit(1))


def check_auction(request: TransportRequest, price_km: int) -> None:
    """In an auction: open until its end, and the price below the starting price."""
    if request.auction_ends_at is None:
        return
    if datetime.now(UTC) >= request.auction_ends_at:
        raise HTTPException(status.HTTP_409_CONFLICT, "Licitacija je završena.")
    if request.budget_km and price_km >= request.budget_km:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, T("Ponuda mora biti ispod početne cijene od {price} KM.", price=request.budget_km))


def tell_outbid(db: Session, request: TransportRequest, before: Offer | None, price_km: int, by: str) -> None:
    """The carrier who had the lowest price hears that someone went under it."""
    if before is None or before.carrier_id == by or price_km >= before.price_km:
        return
    notify(db, before.carrier_id, "outbid", T("Neko je ponudio manje: {price} KM", price=price_km), f"/dashboard/ture/{request.id}",
           T("{route}. Licitacija traje još, možeš spustiti svoju cijenu.", route=f"{request.pickup_city} → {request.dropoff_city}"))


def refresh_request_status(db: Session, request: TransportRequest) -> None:
    """While nothing is agreed, the status says whether offers are waiting."""
    if request.status in OPEN:
        db.flush()
        request.status = RequestStatus.HAS_OFFERS if pending_count(db, request.id) else RequestStatus.OPEN


def offers_out(db: Session, offers: list[Offer], viewer_id: str) -> list[OfferOut]:
    """Offers with the carrier card; the other side's contact only on an accepted offer."""
    users = auth_users(db, [o.carrier_id for o in offers] + [o.request.customer_id for o in offers])
    ratings = rating_stats(db, [o.carrier_id for o in offers])
    phones = {
        p.user_id: p.phone
        for p in db.scalars(select(Profile).where(Profile.user_id.in_([o.carrier_id for o in offers] + [o.request.customer_id for o in offers])))
    }

    def contact(user_id: str) -> Contact:
        return Contact(name=users[user_id].name, phone=phones.get(user_id), email=users[user_id].email)

    tracking = tracking_of(db, offers)
    result = []
    for o in offers:
        other = o.request.customer_id if viewer_id == o.carrier_id else o.carrier_id
        result.append(
            OfferOut(
                id=o.id,
                status=o.status,
                price_km=o.price_km,
                message=o.message,
                created_at=o.created_at,
                carrier=OfferCarrier(
                    user_id=o.carrier_id,
                    display_name=o.carrier.display_name or users[o.carrier_id].name,
                    avatar_url=users[o.carrier_id].image,
                    type=o.carrier.type,
                    company_verified=o.carrier.company_verified,
                    base_city=o.carrier.base_city,
                    rating_average=ratings.get(o.carrier_id, (None, 0))[0],
                    rating_count=ratings.get(o.carrier_id, (None, 0))[1],
                ),
                vehicle=VehicleOut.model_validate(o.vehicle) if o.vehicle else None,
                request=RequestOut.model_validate(o.request),
                contact=contact(other) if o.status == OfferStatus.ACCEPTED and other != DELETED_ID else None,
                agreed_date=o.agreed_date,
                tracking=tracking.get(o.id),
            )
        )
    return result


def load_offers():
    return select(Offer).options(selectinload(Offer.request), selectinload(Offer.carrier), selectinload(Offer.vehicle))


def get_request(db: Session, request_id: int, lock: bool = False) -> TransportRequest:
    """`lock`: hold the row until commit, so a second accept or offer on it waits and then sees the new status."""
    request = db.get(TransportRequest, request_id, with_for_update=lock, populate_existing=lock)
    if request is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zahtjev ne postoji.")
    return request


def get_offer(db: Session, offer_id: int) -> Offer:
    offer = db.scalar(load_offers().where(Offer.id == offer_id))
    if offer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ponuda ne postoji.")
    return offer


def visible_request(db: Session, request_id: int, viewer_id: str) -> tuple[TransportRequest, Offer | None]:
    """The request and the viewer's own offer on it, or 404 if the viewer may not see it."""
    request = get_request(db, request_id)
    mine = db.scalar(load_offers().where(Offer.request_id == request.id, Offer.carrier_id == viewer_id))
    # Closed requests stay visible only to the owner and to carriers who made an offer
    shown = request.target_carrier_id in (None, viewer_id)
    if not (request.customer_id == viewer_id or mine or (shown and is_still_open(request))):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zahtjev ne postoji.")
    return request, mine


@router.get("/requests/{request_id}", response_model=RequestDetail)
def request_detail(request_id: int, user: AuthUser, db: Session = Depends(get_db)):
    """A request as its owner sees it, or as a carrier sees it (with their own offer)."""
    expire_overdue(db)
    request, mine = visible_request(db, request_id, user.id)
    is_mine = request.customer_id == user.id

    carrier = db.get(CarrierProfile, user.id)
    distance = None
    if carrier and carrier.base_lat is not None and carrier.base_lng is not None:
        ends = [(request.pickup_lat, request.pickup_lng), (request.dropoff_lat, request.dropoff_lng)]
        known = [distance_km(carrier.base_lat, carrier.base_lng, lat, lng) for lat, lng in ends if lat is not None and lng is not None]
        distance = round(min(known)) if known else None

    customer = auth_users(db, [request.customer_id])[request.customer_id]
    per_km, samples = market_price_per_km(db)
    return RequestDetail(
        **RequestOut.model_validate(request).model_dump(),
        is_mine=is_mine,
        customer_name=first_name(customer),
        distance_km=distance,
        pending_offers=pending_count(db, request.id),
        my_offer=offers_out(db, [mine], user.id)[0] if mine else None,
        market_price_per_km=per_km,
        market_samples=samples,
        clashing_jobs=clashing_jobs(db, user.id, request),
        lowest_price_km=lowest.price_km if request.auction_ends_at and (lowest := lowest_price(db, request.id)) else None,
    )


# Below this many accepted offers an average says nothing
MIN_MARKET_SAMPLES = 3


def market_price_per_km(db: Session) -> tuple[Decimal | None, int]:
    """What carriers on LogistiX agreed to, in KM per straight-line km (weighted by distance)."""
    rows = db.scalars(select(Offer).options(selectinload(Offer.request)).where(Offer.status == OfferStatus.ACCEPTED)).all()
    total_price = total_km = samples = 0
    for o in rows:
        r = o.request
        if None in (r.pickup_lat, r.pickup_lng, r.dropoff_lat, r.dropoff_lng):
            continue
        km = distance_km(r.pickup_lat, r.pickup_lng, r.dropoff_lat, r.dropoff_lng)
        if km < 5:
            continue
        total_price, total_km, samples = total_price + o.price_km, total_km + km, samples + 1
    if samples < MIN_MARKET_SAMPLES:
        return None, samples
    return Decimal(total_price / total_km).quantize(Decimal("0.01")), samples


def clashing_jobs(db: Session, carrier_id: str, request: TransportRequest) -> int:
    """Agreed jobs of this carrier whose days overlap the request's days."""
    start, end = request.transport_date, request.transport_date_to or request.transport_date
    jobs = db.scalars(
        select(Offer).options(selectinload(Offer.request)).where(
            Offer.carrier_id == carrier_id, Offer.status == OfferStatus.ACCEPTED, Offer.request_id != request.id
        )
    ).all()
    return sum(1 for o in jobs if o.request.transport_date <= end and (o.request.transport_date_to or o.request.transport_date) >= start)


ALREADY_SENT = {
    OfferStatus.PENDING: "Ponudu si već poslao. Sačekaj odgovor korisnika.",
    OfferStatus.WITHDRAWN: "Povukao si ponudu za ovaj zahtjev, pa ne možeš poslati novu.",
    OfferStatus.ACCEPTED: "Korisnik je već odgovorio na tvoju ponudu.",
    OfferStatus.REJECTED: "Korisnik je već odgovorio na tvoju ponudu.",
}


@router.post("/requests/{request_id}/offers", response_model=OfferOut, status_code=status.HTTP_201_CREATED)
def send_offer(request_id: int, data: OfferIn, user: AuthUser, db: Session = Depends(get_db)):
    """One offer per request: after it the carrier waits for the answer; another price is agreed in the conversation."""
    profile = db.get(Profile, user.id)
    carrier = db.get(CarrierProfile, user.id)
    if profile is None or profile.role != Role.CARRIER or carrier is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo prevoznici šalju ponude.")
    if carrier.setup_step < 4:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Završi profil prevoznika prije slanja ponude.")

    request = get_request(db, request_id, lock=True)
    # A private request does not exist for other carriers
    if request.target_carrier_id not in (None, user.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zahtjev ne postoji.")
    if request.customer_id == user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ne možeš poslati ponudu na svoj zahtjev.")
    if not is_still_open(request):
        raise HTTPException(status.HTTP_409_CONFLICT, "Zahtjev više ne prima ponude.")
    if data.vehicle_id is not None:
        vehicle = db.get(Vehicle, data.vehicle_id)
        if vehicle is None or vehicle.carrier_id != user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Vozilo ne postoji.")

    offer = db.scalar(select(Offer).where(Offer.request_id == request.id, Offer.carrier_id == user.id))
    if offer is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, ALREADY_SENT[offer.status])
    check_auction(request, data.price_km)
    before = lowest_price(db, request.id) if request.auction_ends_at else None
    limits.check(db, user.id, "offer")
    note = (data.message or "").strip() or None
    offer = Offer(
        request_id=request.id, carrier_id=user.id, price_km=data.price_km, vehicle_id=data.vehicle_id, message=note, status=OfferStatus.PENDING
    )
    db.add(offer)
    refresh_request_status(db, request)
    db.flush()
    # The offer opens the conversation; its note is the carrier's first message
    system_message(db, offer.id, T("Ponuda poslata: {price} KM.", price=data.price_km), user.id)
    if note:
        db.add(Message(offer_id=offer.id, sender_id=user.id, body=note))
    name = carrier.display_name or auth_users(db, [user.id])[user.id].name or "Prevoznik"
    notify(db, request.customer_id, "offer_new", T("Nova ponuda: {price} KM", price=data.price_km), f"/dashboard/zahtjevi/{request.id}",
           T("{name} za {route}.", name=name, route=f"{request.pickup_city} → {request.dropoff_city}"),
           Mail(route=(request.pickup_city, request.dropoff_city), facts=[("Cijena", f"{data.price_km} KM"), ("Prevoznik", name)],
                text="Pogledaj ponudu, pa se u razgovoru dogovori o cijeni i danu ili je odbij."))
    tell_outbid(db, request, before, data.price_km, user.id)
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]


@router.get("/requests/{request_id}/offers", response_model=list[OfferOut])
def request_offers(request_id: int, user: AuthUser, db: Session = Depends(get_db)):
    """Offers on the customer's own request; withdrawn ones are left out."""
    request = get_request(db, request_id)
    if request.customer_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zahtjev ne postoji.")
    query = load_offers().where(Offer.request_id == request.id, Offer.status != OfferStatus.WITHDRAWN).order_by(Offer.price_km)
    return offers_out(db, list(db.scalars(query)), user.id)


@router.post("/offers/{offer_id}/reject", response_model=OfferOut)
def reject_offer(offer_id: int, user: AuthUser, db: Session = Depends(get_db)):
    offer = get_offer(db, offer_id)
    if offer.request.customer_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ponuda ne postoji.")
    if offer.status != OfferStatus.PENDING:
        raise HTTPException(status.HTTP_409_CONFLICT, "Na ovu ponudu je već odgovoreno.")
    offer.status = OfferStatus.REJECTED
    refresh_request_status(db, offer.request)
    system_message(db, offer.id, "Korisnik je odbio ponudu.", user.id)
    notify(db, offer.carrier_id, "offer_rejected", "Ponuda je odbijena", f"/dashboard/ture/{offer.request_id}",
           T("Korisnik je odbio tvoju ponudu za {route}.", route=f"{offer.request.pickup_city} → {offer.request.dropoff_city}"))
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]


@router.post("/offers/{offer_id}/lower", response_model=OfferOut)
def lower_offer(offer_id: int, data: LowerIn, user: AuthUser, db: Session = Depends(get_db)):
    """In an auction a carrier may go under their own price while it lasts; never up."""
    offer = get_offer(db, offer_id)
    if offer.carrier_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ponuda ne postoji.")
    request = get_request(db, offer.request_id, lock=True)
    if request.auction_ends_at is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Cijena se mijenja samo u licitaciji. Ovdje se dogovori u razgovoru.")
    if offer.status != OfferStatus.PENDING or not is_still_open(request):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ova ponuda se više ne može mijenjati.")
    if data.price_km >= offer.price_km:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, T("Nova cijena mora biti niža od tvojih {price} KM.", price=offer.price_km))
    check_auction(request, data.price_km)
    before = lowest_price(db, request.id, besides=user.id)
    offer.price_km = data.price_km
    system_message(db, offer.id, T("Ponuda spuštena na {price} KM.", price=data.price_km), user.id)
    notify(db, request.customer_id, "offer_new", T("Niža ponuda: {price} KM", price=data.price_km), f"/dashboard/zahtjevi/{request.id}",
           T("Prevoznik je spustio cijenu za {route}.", route=f"{request.pickup_city} → {request.dropoff_city}"))
    tell_outbid(db, request, before, data.price_km, user.id)
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]


@router.post("/offers/{offer_id}/withdraw", response_model=OfferOut)
def withdraw_offer(offer_id: int, user: AuthUser, db: Session = Depends(get_db)):
    offer = get_offer(db, offer_id)
    if offer.carrier_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ponuda ne postoji.")
    if offer.status != OfferStatus.PENDING:
        raise HTTPException(status.HTTP_409_CONFLICT, "Samo ponuda na čekanju se može povući.")
    offer.status = OfferStatus.WITHDRAWN
    refresh_request_status(db, offer.request)
    system_message(db, offer.id, "Prevoznik je povukao ponudu.", user.id)
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]


@router.get("/me/offers", response_model=list[OfferOut])
def my_offers(user: AuthUser, db: Session = Depends(get_db)):
    """Carrier: offers they sent. Customer: offers on their requests. Newest first, withdrawn left out."""
    profile = db.get(Profile, user.id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil još nije napravljen.")
    expire_overdue(db)
    query = load_offers().where(Offer.status != OfferStatus.WITHDRAWN).order_by(Offer.updated_at.desc())
    if profile.role == Role.CARRIER:
        query = query.where(Offer.carrier_id == user.id)
    else:
        query = query.join(Offer.request).where(TransportRequest.customer_id == user.id)
    return offers_out(db, list(db.scalars(query)), user.id)
