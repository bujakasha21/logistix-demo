"""Which carriers a request is for: by distance, by the kinds of cargo they take, and by what their vehicles can carry."""

from math import asin, cos, radians, sin, sqrt

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.chat import days
from app.models import CarrierProfile, Profile, Role, TransportRequest
from app.notify import Mail, notify

# A popular route must not turn one request into hundreds of mails; the bell has no such limit
MAX_MAILS = 10

TURN_OFF = "Mailove o novim turama možeš isključiti u svom profilu na LogistiX-u."


def distance_km(lat1, lng1, lat2, lng2) -> float:
    """Great-circle (haversine) distance."""
    lat1, lng1, lat2, lng2 = map(lambda v: radians(float(v)), (lat1, lng1, lat2, lng2))
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(a))


def distance_in_area(carrier: CarrierProfile, request: TransportRequest) -> float | None:
    """Km from the carrier's base to the nearer end of the route; None when both ends are outside their radius."""
    if carrier.base_lat is None or carrier.base_lng is None or not carrier.radius_km:
        return None
    ends = [(request.pickup_lat, request.pickup_lng), (request.dropoff_lat, request.dropoff_lng)]
    distances = [distance_km(carrier.base_lat, carrier.base_lng, lat, lng) for lat, lng in ends if lat is not None and lng is not None]
    return min(distances) if distances and min(distances) <= carrier.radius_km else None


def can_carry(carrier: CarrierProfile, request: TransportRequest) -> bool:
    if request.category not in carrier.services:
        return False
    return request.weight_kg is None or not carrier.vehicles or max(v.payload_kg for v in carrier.vehicles) >= request.weight_kg


def announce(db: Session, request: TransportRequest) -> None:
    """Tell the carriers a new public request suits about it, nearest first."""
    carriers = db.scalars(
        select(CarrierProfile)
        .join(Profile)
        .options(selectinload(CarrierProfile.vehicles))
        .where(
            Profile.role == Role.CARRIER,
            Profile.blocked_at.is_(None),
            # An admin only has the admin pages, whatever role is underneath
            Profile.is_admin.is_(False),
            CarrierProfile.setup_step >= 4,
            CarrierProfile.user_id != request.customer_id,
        )
    )
    near = [(km, c) for c in carriers if (km := distance_in_area(c, request)) is not None and can_carry(c, request)]
    near.sort(key=lambda pair: pair[0])

    mails = 0
    for km, carrier in near:
        by_mail = carrier.ride_mails and mails < MAX_MAILS
        mails += by_mail
        where = "u tvom mjestu" if km < 1 else f"{round(km)} km od tebe"
        mail = Mail(
            route=(request.pickup_city, request.dropoff_city),
            facts=[("Kada", days(request)), ("Udaljenost", where)],
            text="Neko u tvom krugu traži prevoz. Pogledaj detalje i pošalji svoju cijenu.",
            note=TURN_OFF,
        )
        notify(db, carrier.user_id, "new_ride", f"Nova tura: {request.pickup_city} → {request.dropoff_city}", f"/dashboard/ture/{request.id}",
               f"{days(request)}, {where}. Pogledaj i pošalji ponudu.", mail if by_mail else None)
