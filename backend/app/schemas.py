from datetime import date, datetime
from decimal import Decimal

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.i18n import for_reader
from app.models import CarrierType, MessageKind, OfferStatus, ProposalStatus, ReportReason, ReportStatus, RequestCategory, RequestSize, RequestStatus, RoadProblem, Role, TrackingStage, VehicleType


# Request photos are our own uploads only; the file name pattern matches what the web app saves
MAX_PHOTOS = 5
PHOTO_URL = r"^/api/request-photos/[\w-]+\.(jpg|png|webp)$"
REPORT_PHOTO_URL = r"^/api/report-photos/[\w-]+\.(jpg|png|webp)$"


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Profile ---

class DeletionStatus(BaseModel):
    # The last agreed transport that is not over; the account can be deleted after it
    waiting_until: date | None


class DeletedFiles(BaseModel):
    """Image addresses the web app removes from its storage."""

    vehicles: list[str]
    requests: list[str]
    reports: list[str]


class ProfileOut(ORMModel):
    user_id: str
    role: Role
    phone: str | None
    city: str | None
    created_at: datetime
    is_admin: bool = False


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
    size: RequestSize | None = None
    weight_kg: int | None = Field(default=None, gt=0, le=40000)
    budget_km: int | None = Field(default=None, gt=0, le=100000)
    pickup_floor: int | None = Field(default=None, ge=0, le=30)
    pickup_elevator: bool | None = None
    dropoff_floor: int | None = Field(default=None, ge=0, le=30)
    dropoff_elevator: bool | None = None
    needs_help: bool = False
    urgent: bool = False
    # Auction length in hours; None = ordinary offers
    auction_hours: Literal[24, 48, 72] | None = None
    photos: list[Annotated[str, Field(pattern=PHOTO_URL)]] = Field(default_factory=list, max_length=MAX_PHOTOS)
    # Set only when publishing; an edit keeps the request's audience
    target_carrier_id: str | None = Field(default=None, max_length=100)

    @model_validator(mode="after")
    def check_range(self):
        if self.transport_date < date.today():
            raise ValueError("Datum prevoza ne može biti u prošlosti.")
        if self.transport_date_to and self.transport_date_to < self.transport_date:
            raise ValueError("Datum 'do' ne može biti prije datuma 'od'.")
        return self


# What is left of the description on a deleted account's finished job
DELETED_CARGO = "Opis je obrisan."


class RequestOut(ORMModel):
    id: int
    category: RequestCategory
    cargo: str
    pickup_city: str
    dropoff_city: str
    transport_date: date
    transport_date_to: date | None
    size: RequestSize | None = None
    weight_kg: int | None = None
    budget_km: int | None = None
    pickup_floor: int | None = None
    pickup_elevator: bool | None = None
    dropoff_floor: int | None = None
    dropoff_elevator: bool | None = None
    needs_help: bool = False
    urgent: bool = False
    auction_ends_at: datetime | None = None
    photos: list[str] = []
    target_carrier_id: str | None = None
    status: RequestStatus
    created_at: datetime
    pickup_lat: Decimal | None
    pickup_lng: Decimal | None
    dropoff_lat: Decimal | None
    dropoff_lng: Decimal | None

    @field_validator("cargo")
    @classmethod
    def deleted_cargo(cls, cargo: str) -> str:
        return for_reader(cargo) if cargo == DELETED_CARGO else cargo


class NearbyRequestOut(RequestOut):
    # Straight-line distance from the carrier's base to the nearer end of the route
    distance_km: int
    # This carrier's own offer on it, if any
    my_offer_status: OfferStatus | None = None


class ReturnTripOut(RequestOut):
    # From where the chosen tour ends to this one's pickup, and from its dropoff to the carrier's base
    from_dropoff_km: int
    to_base_km: int


class OnTheWayOut(RequestOut):
    # Extra straight-line km the drive gets with this request
    detour_km: int
    my_offer_status: OfferStatus | None = None


class EmptyTripIn(BaseModel):
    """Both towns come from our list, because without coordinates nothing can be found on the way."""

    from_city: str = Field(min_length=2, max_length=100)
    from_lat: Decimal = Field(ge=-90, le=90)
    from_lng: Decimal = Field(ge=-180, le=180)
    to_city: str = Field(min_length=2, max_length=100)
    to_lat: Decimal = Field(ge=-90, le=90)
    to_lng: Decimal = Field(ge=-180, le=180)
    date_from: date
    date_to: date | None = None

    @model_validator(mode="after")
    def check(self):
        if self.date_from < date.today() or (self.date_to and self.date_to < self.date_from):
            raise ValueError("Datum nije ispravan.")
        if (self.from_lat, self.from_lng) == (self.to_lat, self.to_lng):
            raise ValueError("Polazak i dolazak su isto mjesto.")
        return self


class EmptyTripOut(BaseModel):
    id: int
    from_city: str
    to_city: str
    date_from: date
    date_to: date | None
    rides: list[OnTheWayOut]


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
    ride_mails: bool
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
    ride_mails: bool | None = None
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


class PublicReview(BaseModel):
    rating: int
    comment: str | None
    author_name: str
    pickup_city: str
    dropoff_city: str
    created_at: datetime


class CarrierPublic(CarrierCard):
    """A carrier's public profile. No phone or email: contact comes with an agreed job."""

    base_lat: Decimal | None
    base_lng: Decimal | None
    vehicles: list[VehicleOut]  # type: ignore[assignment]  (the full vehicles, not only their types)
    member_since: datetime
    completed_jobs: int
    rating: float | None
    rating_count: int
    reviews: list[PublicReview]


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

class LowerIn(BaseModel):
    price_km: int = Field(gt=0, le=100000)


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
    # From published ratings by customers; none until the first one
    rating_average: float | None = None
    rating_count: int = 0


class StageIn(BaseModel):
    stage: TrackingStage


class LocationIn(BaseModel):
    lat: Decimal = Field(ge=-90, le=90)
    lng: Decimal = Field(ge=-180, le=180)


class ProblemIn(BaseModel):
    kind: RoadProblem
    note: str | None = Field(default=None, max_length=300)
    # Only when the carrier chose to send it
    location: LocationIn | None = None


class Problem(BaseModel):
    kind: RoadProblem
    note: str | None
    at: datetime


class TrackingStep(BaseModel):
    stage: TrackingStage
    at: datetime


class Tracking(BaseModel):
    steps: list[TrackingStep]
    # Only while the job is on the road
    lat: Decimal | None = None
    lng: Decimal | None = None
    seen_at: datetime | None = None
    problem: Problem | None = None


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
    # The day both sides confirmed; price_km is then the agreed price
    agreed_date: date | None = None
    # Agreed jobs only
    tracking: Tracking | None = None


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
    # Auction: the lowest pending price, without who sent it
    lowest_price_km: int | None = None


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


# --- Conversation and agreement ---

class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class ProposalIn(BaseModel):
    price_km: int = Field(gt=0, le=100000)
    transport_date: date


class MessageOut(ORMModel):
    id: int
    kind: MessageKind
    body: str | None
    price_km: int | None
    transport_date: date | None
    proposal_status: ProposalStatus | None
    created_at: datetime
    # Written (or for a system line: caused) by the viewer
    mine: bool = False


class OtherSide(BaseModel):
    """Who the viewer is talking to. Phone and email are in the offer's contact, once they agree."""

    name: str
    avatar_url: str | None
    city: str | None
    member_since: datetime
    rating_average: float | None
    rating_count: int
    # Agreed jobs whose day has passed
    completed_jobs: int


class ThreadOut(BaseModel):
    offer: OfferOut
    # The viewer is the customer of the request (otherwise the carrier)
    as_customer: bool
    # Carrier's name for the customer; the customer's first name for the carrier
    other_name: str
    other: OtherSide
    messages: list[MessageOut]
    # Messages while the offer is waiting or agreed; proposals only while it waits and the request is open
    can_write: bool
    can_propose: bool
    # Days a proposal may name: the request's window, from today on
    date_from: date
    date_to: date


class ConversationOut(BaseModel):
    offer: OfferOut
    as_customer: bool
    other_name: str
    last_message: MessageOut | None
    unread: int


class UnreadOut(BaseModel):
    count: int


# --- Reviews ---

class ReviewIn(BaseModel):
    happened: bool
    rating: int | None = Field(default=None, ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def rating_when_it_happened(self):
        if self.happened and self.rating is None:
            raise ValueError("Ocjena je obavezna kad je prevoz obavljen.")
        if not self.happened:
            self.rating = None
        return self


class ReviewOut(BaseModel):
    id: int
    offer_id: int
    happened: bool
    rating: int | None
    comment: str | None
    created_at: datetime
    # The other person in it: the author for a received review, the subject for a given one
    other_name: str
    pickup_city: str
    dropoff_city: str
    agreed_date: date | None


class DueReview(BaseModel):
    """A finished job waiting for the viewer's word"""

    offer: OfferOut
    as_customer: bool
    other_name: str


class MyReviews(BaseModel):
    received: list[ReviewOut]
    given: list[ReviewOut]
    # Received, not shown yet (the viewer has not rated back and 14 days have not passed)
    hidden: int
    average: float | None
    count: int


# --- Notifications (the bell) ---

class NotificationOut(ORMModel):
    id: int
    kind: str
    title: str
    body: str | None
    link: str
    created_at: datetime
    read_at: datetime | None


class NotificationList(BaseModel):
    items: list[NotificationOut]
    unread: int


# --- Admin ---

class AdminCarrier(ORMModel):
    type: CarrierType
    display_name: str | None
    company_id_number: str | None
    company_verified: bool
    base_city: str | None
    setup_step: int


class AdminUser(BaseModel):
    user_id: str
    name: str | None
    email: str | None
    role: Role
    is_admin: bool
    created_at: datetime
    blocked_at: datetime | None
    blocked_reason: str | None
    requests: int
    offers: int
    carrier: AdminCarrier | None


class BlockIn(BaseModel):
    reason: str = Field(min_length=2, max_length=300)


class VerifyIn(BaseModel):
    verified: bool


class AdminOverview(BaseModel):
    users: int
    carriers: int
    # Last 30 days
    new_users: int
    blocked: int
    jib_waiting: int
    reports_open: int
    requests: int
    requests_open: int
    offers: int
    # Agreed jobs: the transport day has passed / is still ahead, with what the two sides agreed on
    jobs_done: int
    jobs_upcoming: int
    done_km: int
    upcoming_km: int
    avg_job_km: int | None
    months: list[MonthStats]


class AdminJob(BaseModel):
    id: int
    category: RequestCategory
    cargo: str
    pickup_city: str
    dropoff_city: str
    transport_date: date
    transport_date_to: date | None
    status: RequestStatus
    created_at: datetime
    private: bool
    customer_name: str | None
    customer_email: str | None
    offers: int
    # Only once agreed
    carrier_id: str | None
    carrier_name: str | None
    price_km: int | None
    agreed_date: date | None


class ReportIn(BaseModel):
    """What is reported: a carrier's profile, a request (its customer) or a conversation (the other side)."""

    target: Literal["carrier", "request", "offer"]
    id: str = Field(min_length=1, max_length=100)
    reason: ReportReason
    details: str = Field(min_length=5, max_length=2000)


class ReportPerson(BaseModel):
    user_id: str
    name: str
    email: str | None


class AdminReport(BaseModel):
    id: int
    reporter: ReportPerson
    subject: ReportPerson
    subject_blocked: bool
    subject_is_carrier: bool
    # All reports about this person, this one included
    subject_reports: int
    reason: ReportReason
    details: str
    status: ReportStatus
    created_at: datetime
    closed_at: datetime | None
    # profile, request or conversation
    source: Literal["profile", "request", "conversation"]
    route: str | None
    # One of the two wrote last and waits for the admin
    to_answer: bool


class ReportCreated(BaseModel):
    id: int


class ReportMessageIn(BaseModel):
    """Text, photos or both."""

    body: str = Field(default="", max_length=2000)
    photos: list[Annotated[str, Field(pattern=REPORT_PHOTO_URL)]] = Field(default_factory=list, max_length=MAX_PHOTOS)

    @model_validator(mode="after")
    def not_empty(self):
        self.body = self.body.strip()
        if not self.body and not self.photos:
            raise ValueError("Poruka je prazna.")
        return self


class AdminReportMessageIn(ReportMessageIn):
    to: Literal["reporter", "subject"]


class ReportMessageOut(ORMModel):
    id: int
    from_admin: bool
    body: str
    photos: list[str]
    created_at: datetime


class MyReport(BaseModel):
    """A report the user sent, or (`about_me`) one the admin asks them about. About the second kind they
    learn only that the admin wrote to them: no reason, no text and no reporter."""

    id: int
    about_me: bool
    subject_name: str | None
    reason: ReportReason | None
    details: str | None
    # For `about_me` only open or not: how it ended is between the admin and the reporter
    status: ReportStatus
    created_at: datetime
    # The admin wrote last and waits for an answer
    to_answer: bool


class MyReportThread(MyReport):
    messages: list[ReportMessageOut]


class ReportFacts(BaseModel):
    """What the app itself knows about a person, to weigh their word against."""

    role: Role
    is_admin: bool
    blocked: bool
    member_since: datetime
    email_verified: bool
    has_phone: bool
    # Other accounts with the same phone number
    phone_shared_with: int
    company_verified: bool
    completed_jobs: int
    cancelled_requests: int
    rating_average: float | None
    rating_count: int
    # Different people who reported them
    reported_by: int
    reports_sent: int
    reports_sent_dismissed: int


class ReportedMessage(BaseModel):
    """A line of the conversation the report was sent from."""

    id: int
    # null: the app itself
    author: Literal["reporter", "subject"] | None
    kind: MessageKind
    body: str | None
    price_km: int | None
    transport_date: date | None
    proposal_status: ProposalStatus | None
    created_at: datetime


class AdminReportDetail(AdminReport):
    reporter_facts: ReportFacts
    subject_facts: ReportFacts
    reporter_messages: list[ReportMessageOut]
    subject_messages: list[ReportMessageOut]
    conversation: list[ReportedMessage]
    agreed_km: int | None
    agreed_date: date | None


class ReportClose(BaseModel):
    status: ReportStatus


# --- Notifications on the device ---

class PushKey(BaseModel):
    key: str | None


class PushOn(BaseModel):
    on: bool


class PushEndpoint(BaseModel):
    endpoint: str = Field(max_length=1000)


class PushDeviceIn(PushEndpoint):
    p256dh: str = Field(max_length=100)
    auth: str = Field(max_length=40)
