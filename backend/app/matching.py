"""Which carriers a request is for: by distance or an empty drive they announced, by the kinds of cargo they take, and by what their vehicles can carry."""

from datetime import date
from math import asin, cos, radians, sin, sqrt

from sqlalchemy import func, select
from sqlalchemy.orm import Session, contains_eager, selectinload

from app.chat import days
from app.i18n import T
from app.models import CarrierProfile, EmptyTrip, Profile, RequestCategory, Role, TransportRequest, VehicleType
from app.notify import Mail, notify

# A popular route must not turn one request into hundreds of mails; the bell has no such limit
MAX_MAILS = 10

# Carriers pick one of these weight classes for a vehicle: do 3,5 t, 3,5-7,5 t, 7,5-12 t, preko 12 t
PAYLOAD_CLASSES = (3500, 7500, 12000, 40000)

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


def detour_km(trip: EmptyTrip, request: TransportRequest) -> float | None:
    """Extra km when the request is done along the way; None when it is too far off or on other days.

    Going the opposite way adds about twice the length of the request, so direction needs no check of its own.
    """
    if None in (request.pickup_lat, request.pickup_lng, request.dropoff_lat, request.dropoff_lng):
        return None
    if request.transport_date > (trip.date_to or trip.date_from) or (request.transport_date_to or request.transport_date) < trip.date_from:
        return None
    start, end = (trip.from_lat, trip.from_lng), (trip.to_lat, trip.to_lng)
    pickup, dropoff = (request.pickup_lat, request.pickup_lng), (request.dropoff_lat, request.dropoff_lng)
    direct = distance_km(*start, *end)
    detour = distance_km(*start, *pickup) + distance_km(*pickup, *dropoff) + distance_km(*dropoff, *end) - direct
    return detour if detour <= min(60, max(15, direct * 0.4)) else None


def capacity(payload_kg: int) -> int:
    """The top of the vehicle's weight class; older vehicles were saved with an exact number."""
    return next((top for top in PAYLOAD_CLASSES if payload_kg <= top), payload_kg)


def vehicles_fit(carrier: CarrierProfile, request: TransportRequest) -> bool:
    """Chilled goods need a refrigerated vehicle, and some vehicle must take the weight."""
    if request.category == RequestCategory.CHILLED and not any(v.type == VehicleType.REFRIGERATED for v in carrier.vehicles):
        return False
    return request.weight_kg is None or not carrier.vehicles or max(capacity(v.payload_kg) for v in carrier.vehicles) >= request.weight_kg


def can_carry(carrier: CarrierProfile, request: TransportRequest) -> bool:
    # Chilled is not a service the carrier picks: the refrigerated vehicle decides
    if request.category != RequestCategory.CHILLED and request.category not in carrier.services:
        return False
    return vehicles_fit(carrier, request)


def announce(db: Session, request: TransportRequest) -> None:
    """Tell the carriers a new public request suits about it: first those already driving that way, then the nearest."""
    carriers = db.scalars(
        select(CarrierProfile)
        .join(Profile)
        .options(contains_eager(CarrierProfile.profile), selectinload(CarrierProfile.vehicles))
        .where(
            Profile.role == Role.CARRIER,
            Profile.blocked_at.is_(None),
            # An admin only has the admin pages, whatever role is underneath
            Profile.is_admin.is_(False),
            CarrierProfile.setup_step >= 4,
            CarrierProfile.user_id != request.customer_id,
        )
    )
    trips: dict[str, EmptyTrip] = {}
    for trip in db.scalars(select(EmptyTrip).where(func.coalesce(EmptyTrip.date_to, EmptyTrip.date_from) >= date.today()).order_by(EmptyTrip.date_from)):
        if detour_km(trip, request) is not None:
            trips.setdefault(trip.carrier_id, trip)
    suited = [(distance_in_area(c, request), c) for c in carriers if can_carry(c, request)]
    suited = [(km, c) for km, c in suited if km is not None or c.user_id in trips]
    suited.sort(key=lambda pair: (pair[1].user_id not in trips, pair[0] or 0))

    mails = 0
    for km, carrier in suited:
        by_mail = carrier.ride_mails and mails < MAX_MAILS
        mails += by_mail
        if trip := trips.get(carrier.user_id):
            title = "Hitno, tura na tvom putu: {route}" if request.urgent else "Tura na tvom putu: {route}"
            way = f"{trip.from_city} → {trip.to_city}"
            where = T("na putu {trip}", trip=way)
            fact = ("Tvoja vožnja", way)
            text = "Ova tura je na putu koji si najavio/la kao prazan. Pogledaj detalje i pošalji svoju cijenu."
        else:
            title = "Hitno, nova tura: {route}" if request.urgent else "Nova tura: {route}"
            where = "u tvom mjestu" if km < 1 else T("{km} km od tebe", km=round(km))
            fact = ("Udaljenost", where)
            text = "Neko u tvom krugu traži prevoz. Pogledaj detalje i pošalji svoju cijenu."
        if request.urgent:
            text = T("Korisniku je prevoz hitan. {text}", text=text)
        mail = Mail(
            route=(request.pickup_city, request.dropoff_city),
            facts=[("Kada", days(request)), fact],
            text=text,
            note=TURN_OFF,
        )
        notify(db, carrier.user_id, "new_ride", T(title, route=f"{request.pickup_city} → {request.dropoff_city}"), f"/dashboard/ture/{request.id}",
               T("{days}, {where}. Pogledaj i pošalji ponudu.", days=days(request), where=where), mail if by_mail else None)
