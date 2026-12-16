"""Numbers for the carrier's dashboard, fuel prices and return trips."""

from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, FuelPrice, Offer, OfferStatus, TransportRequest
from app.routers.offers import get_request
from app.matching import distance_km
from app.routers.requests import still_open
from app.schemas import CarrierStats, FuelPrices, MonthStats, RequestOut, ReturnTripOut

router = APIRouter(tags=["analytics"])

# A request close to where the last one ends counts as a return trip
RETURN_PICKUP_KM = 40


def job_day(offer: Offer) -> date:
    """The day both sides agreed on; offers accepted before agreements existed have only the request's last day."""
    return offer.agreed_date or offer.request.transport_date_to or offer.request.transport_date


def month_keys(today: date, count: int) -> list[str]:
    keys, year, month = [], today.year, today.month
    for _ in range(count):
        keys.append(f"{year:04d}-{month:02d}")
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return keys[::-1]


@router.get("/me/carrier-stats", response_model=CarrierStats)
def carrier_stats(user: AuthUser, db: Session = Depends(get_db)):
    """A job is an accepted offer; it counts as done once its agreed day has passed."""
    if db.get(CarrierProfile, user.id) is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo prevoznici imaju ovu analitiku.")
    offers = db.scalars(
        select(Offer).options(selectinload(Offer.request)).where(Offer.carrier_id == user.id, Offer.status != OfferStatus.WITHDRAWN)
    ).all()
    today = date.today()
    by_status = defaultdict(list)
    for o in offers:
        by_status[o.status].append(o)
    accepted = by_status[OfferStatus.ACCEPTED]
    done = [o for o in accepted if job_day(o) < today]
    upcoming = [o for o in accepted if job_day(o) >= today]
    answered = len(accepted) + len(by_status[OfferStatus.REJECTED])

    months = {key: MonthStats(month=key, offers=0, jobs=0, earned_km=0) for key in month_keys(today, 6)}
    for o in offers:
        sent = f"{o.created_at:%Y-%m}"
        if sent in months:
            months[sent].offers += 1
    for o in done:
        # Earnings fall in the month the job was driven
        key = f"{job_day(o):%Y-%m}"
        if key in months:
            months[key].jobs += 1
            months[key].earned_km += o.price_km

    return CarrierStats(
        offers_sent=len(offers),
        offers_pending=len(by_status[OfferStatus.PENDING]),
        offers_accepted=len(accepted),
        offers_rejected=len(by_status[OfferStatus.REJECTED]),
        acceptance_rate=round(100 * len(accepted) / answered) if answered else None,
        jobs_done=len(done),
        jobs_upcoming=len(upcoming),
        earned_km=sum(o.price_km for o in done),
        upcoming_km=sum(o.price_km for o in upcoming),
        avg_job_km=round(sum(o.price_km for o in accepted) / len(accepted)) if accepted else None,
        months=list(months.values()),
    )


@router.get("/fuel-prices/latest", response_model=FuelPrices | None)
def latest_fuel_prices(user: AuthUser, db: Session = Depends(get_db)):
    """The newest day we have, the day before it, and diesel over the last readings."""
    days = db.scalars(select(FuelPrice.day).distinct().order_by(FuelPrice.day.desc()).limit(30)).all()
    if not days:
        return None
    rows = db.scalars(select(FuelPrice).where(FuelPrice.day.in_(days))).all()
    by_day = defaultdict(dict)
    for row in rows:
        by_day[row.day][row.fuel] = row
    newest = by_day[days[0]]
    return FuelPrices(
        day=days[0],
        source_url=next(iter(newest.values())).source_url,
        prices={fuel: row.price_km for fuel, row in newest.items()},
        previous={fuel: row.price_km for fuel, row in by_day[days[1]].items()} if len(days) > 1 else {},
        diesel_history=[(day, by_day[day]["diesel"].price_km) for day in reversed(days) if "diesel" in by_day[day]],
    )


@router.get("/requests/{request_id}/return-trips", response_model=list[ReturnTripOut])
def return_trips(request_id: int, user: AuthUser, db: Session = Depends(get_db)):
    """Open requests that start near where this one ends and end inside the carrier's area,
    so the drive back is not empty."""
    carrier = db.get(CarrierProfile, user.id)
    if carrier is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo prevoznici vide povratne ture.")
    request = get_request(db, request_id)
    if request.dropoff_lat is None or carrier.base_lat is None or not carrier.radius_km:
        return []

    found = []
    for other in db.scalars(still_open(user.id).where(TransportRequest.id != request.id).limit(500)):
        if None in (other.pickup_lat, other.pickup_lng, other.dropoff_lat, other.dropoff_lng):
            continue
        from_dropoff = distance_km(request.dropoff_lat, request.dropoff_lng, other.pickup_lat, other.pickup_lng)
        to_base = distance_km(other.dropoff_lat, other.dropoff_lng, carrier.base_lat, carrier.base_lng)
        if from_dropoff <= RETURN_PICKUP_KM and to_base <= carrier.radius_km:
            found.append(
                ReturnTripOut(
                    **RequestOut.model_validate(other).model_dump(),
                    from_dropoff_km=round(from_dropoff),
                    to_base_km=round(to_base),
                )
            )
    return sorted(found, key=lambda r: r.from_dropoff_km + r.to_base_km)[:5]
