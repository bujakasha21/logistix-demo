from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models import CarrierType, OfferStatus, RequestCategory, RequestStatus, Role, VehicleType


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Profile ---

class ProfileOut(ORMModel):
    user_id: str
    role: Role
    phone: str | None
    city: str | None
    created_at: datetime


class RoleIn(BaseModel):
    role: Role


class ProfileUpdate(BaseModel):
    phone: str | None = Field(default=None, max_length=32)
    city: str | None = Field(default=None, max_length=100)


# --- Transport requests ---

class RequestCreate(BaseModel):
    category: RequestCategory
    cargo: str = Field(min_length=2, max_length=2000)
    pickup_city: str = Field(min_length=2, max_length=100)
    dropoff_city: str = Field(min_length=2, max_length=100)
    pickup_lat: Decimal | None = Field(default=None, ge=-90, le=90)
    pickup_lng: Decimal | None = Field(default=None, ge=-180, le=180)
    dropoff_lat: Decimal | None = Field(default=None, ge=-90, le=90)
    dropoff_lng: Decimal | None = Field(default=None, ge=-180, le=180)
    transport_date: date
    transport_date_to: date | None = None

    @model_validator(mode="after")
    def check_range(self):
        if self.transport_date < date.today():
            raise ValueError("Datum prevoza ne može biti u prošlosti.")
        if self.transport_date_to and self.transport_date_to < self.transport_date:
            raise ValueError("Datum 'do' ne može biti prije datuma 'od'.")
        return self


class RequestOut(ORMModel):
    id: int
    category: RequestCategory
    cargo: str
    pickup_city: str
    dropoff_city: str
    transport_date: date
    transport_date_to: date | None
    status: RequestStatus
    created_at: datetime
    pickup_lat: Decimal | None
    pickup_lng: Decimal | None
    dropoff_lat: Decimal | None
    dropoff_lng: Decimal | None


class NearbyRequestOut(RequestOut):
    # Straight-line distance from the carrier's base to the nearer end of the route
    distance_km: int
    # This carrier's own offer on it, if any
    my_offer_status: OfferStatus | None = None


class ReturnTripOut(RequestOut):
    # From where the chosen tour ends to this one's pickup, and from its dropoff to the carrier's base
    from_dropoff_km: int
    to_base_km: int


class MyRequestOut(RequestOut):
    pending_offers: int


# --- Carrier profile and vehicles ---

class CarrierProfileOut(ORMModel):
    type: CarrierType
    display_name: str | None
    company_id_number: str | None
    company_verified: bool
    base_city: str | None
    base_lat: Decimal | None
    base_lng: Decimal | None
    radius_km: int | None
    services: list[RequestCategory]
    setup_step: int


class CarrierProfileUpdate(BaseModel):
    type: CarrierType | None = None
    display_name: str | None = Field(default=None, min_length=2, max_length=150)
    company_id_number: str | None = Field(default=None, max_length=20)
    base_city: str | None = Field(default=None, max_length=100)
    base_lat: Decimal | None = Field(default=None, ge=-90, le=90)
    base_lng: Decimal | None = Field(default=None, ge=-180, le=180)
    radius_km: int | None = Field(default=None, ge=10, le=300)
    services: list[RequestCategory] | None = None
    setup_step: int | None = Field(default=None, ge=0, le=4)


class VehicleIn(BaseModel):
    type: VehicleType
    name: str | None = Field(default=None, max_length=80)
    image: str | None = Field(default=None, max_length=300)
    payload_kg: int = Field(gt=0, le=60000)
    volume_m3: Decimal | None = Field(default=None, gt=0, le=200)
    length_cm: int | None = Field(default=None, gt=0)
    width_cm: int | None = Field(default=None, gt=0)
    height_cm: int | None = Field(default=None, gt=0)
    has_lift: bool = False
    fuel_l_per_100km: Decimal | None = Field(default=None, gt=0, le=80)


class VehicleOut(VehicleIn, ORMModel):
    id: int


# --- Lists in the dashboard ---

class CarrierCard(BaseModel):
    user_id: str
    display_name: str
    type: CarrierType
    company_verified: bool
    base_city: str | None
    radius_km: int | None
    services: list[RequestCategory]
    vehicles: list[VehicleType]
    max_payload_kg: int | None
    avatar_url: str | None


class MyStats(BaseModel):
    requests_total: int
    requests_open: int
    completed_jobs: int
    vehicles: int


# --- Public stats for the home page ---

class PublicStats(BaseModel):
    carriers: int
    completed_jobs: int
    cities: int


# --- Offers ---

class OfferIn(BaseModel):
    price_km: int = Field(gt=0, le=100000)
    vehicle_id: int | None = None
    message: str | None = Field(default=None, max_length=1000)


class Contact(BaseModel):
    """The other side's details, shown only once an offer is accepted."""

    name: str
    phone: str | None
    email: str


class OfferCarrier(BaseModel):
    user_id: str
    display_name: str
    avatar_url: str | None
    type: CarrierType
    company_verified: bool
    base_city: str | None


class OfferOut(BaseModel):
    id: int
    status: OfferStatus
    price_km: int
    message: str | None
    created_at: datetime
    carrier: OfferCarrier
    vehicle: VehicleOut | None
    request: RequestOut
    contact: Contact | None


class RequestDetail(RequestOut):
    is_mine: bool
    # First name only, so carriers know who they talk to
    customer_name: str
    distance_km: int | None
    pending_offers: int
    my_offer: OfferOut | None
    # Accepted offers on the platform, per straight-line km; null until there are enough of them
    market_price_per_km: Decimal | None
    market_samples: int
    # This carrier's agreed jobs whose dates overlap this request
    clashing_jobs: int


# --- Carrier analytics ---

class MonthStats(BaseModel):
    month: str  # 2026-12
    offers: int
    jobs: int
    earned_km: int


class CarrierStats(BaseModel):
    offers_sent: int
    offers_pending: int
    offers_accepted: int
    offers_rejected: int
    # Accepted out of answered offers (accepted + rejected), in percent
    acceptance_rate: int | None
    jobs_done: int
    jobs_upcoming: int
    earned_km: int
    upcoming_km: int
    avg_job_km: int | None
    months: list[MonthStats]


class FuelPrices(BaseModel):
    day: date
    source_url: str
    prices: dict[str, Decimal]
    # The reading before this one, to show the change
    previous: dict[str, Decimal]
    diesel_history: list[tuple[date, Decimal]]
