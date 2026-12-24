"""Database tables owned by the FastAPI backend.

The `user`, `session`, `account`, `verification` and `jwks` tables belong to
Better Auth (Next.js). Here we only point at `user.id` through `user_id`.
"""

import enum
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    ARRAY,
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def str_enum(enum_class: type[enum.Enum]) -> Enum:
    # Stored as VARCHAR + CHECK, so adding a value does not need ALTER TYPE
    return Enum(enum_class, native_enum=False, values_callable=lambda e: [m.value for m in e])


class Role(enum.StrEnum):
    CUSTOMER = "customer"
    CARRIER = "carrier"


class CarrierType(enum.StrEnum):
    INDIVIDUAL = "individual"
    COMPANY = "company"


class VehicleType(enum.StrEnum):
    VAN = "van"
    TRUCK = "truck"
    TARP_TRUCK = "tarp_truck"
    SEMI = "semi"
    CAR_TRAILER = "car_trailer"
    REFRIGERATED = "refrigerated"


class RequestCategory(enum.StrEnum):
    MOVING = "moving"
    FURNITURE = "furniture"
    APPLIANCES = "appliances"
    CONSTRUCTION = "construction"
    VEHICLE = "vehicle"
    PALLETS = "pallets"
    WASTE = "waste"
    # Chilled or frozen goods: only carriers with a refrigerated vehicle get these
    CHILLED = "chilled"
    OTHER = "other"


class RequestSize(enum.StrEnum):
    """How much there is to move, in words people use"""

    ONE_ITEM = "one_item"
    FEW_ITEMS = "few_items"
    STUDIO = "studio"
    ONE_BEDROOM = "one_bedroom"
    TWO_BEDROOM = "two_bedroom"
    THREE_PLUS = "three_plus"
    HOUSE = "house"


class RequestStatus(enum.StrEnum):
    OPEN = "open"
    HAS_OFFERS = "has_offers"
    AGREED = "agreed"
    COMPLETED = "completed"
    RATED = "rated"
    CANCELLED = "cancelled"
    EXPIRED = "expired"


class OfferStatus(enum.StrEnum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


class TrackingStage(enum.StrEnum):
    """Steps of an agreed job, in order; the carrier marks them."""

    STARTED = "started"
    LOADED = "loaded"
    ON_THE_WAY = "on_the_way"
    DELIVERED = "delivered"


class RoadProblem(enum.StrEnum):
    """Why a job on the road is standing still."""

    BREAKDOWN = "breakdown"
    TYRE = "tyre"
    ACCIDENT = "accident"
    OTHER = "other"


class MessageKind(enum.StrEnum):
    TEXT = "text"
    # Written by the app when something happens (offer sent, agreement confirmed...)
    SYSTEM = "system"
    # A price and a day one side proposes; the other side confirms or declines
    PROPOSAL = "proposal"


class ProposalStatus(enum.StrEnum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    # A newer proposal in the same conversation replaced it
    SUPERSEDED = "superseded"


class ReportReason(enum.StrEnum):
    SPAM = "spam"
    FRAUD = "fraud"
    RUDE = "rude"
    NO_SHOW = "no_show"
    OTHER = "other"


class ReportStatus(enum.StrEnum):
    OPEN = "open"
    RESOLVED = "resolved"
    DISMISSED = "dismissed"


class Profile(Base):
    """Data every user has, regardless of role."""

    __tablename__ = "profiles"

    user_id: Mapped[str] = mapped_column(String, primary_key=True)
    role: Mapped[Role] = mapped_column(str_enum(Role))
    phone: Mapped[str | None] = mapped_column(String(32))
    city: Mapped[str | None] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # What notifications and mails are written in: the language last used in the web app
    language: Mapped[str] = mapped_column(String(2), default="sr", server_default="sr")
    # Admin is a flag, not a third role: the web app shows an admin only the admin pages,
    # and the role comes back when the flag is taken away
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # A blocked account gets 423 from every endpoint
    blocked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    blocked_reason: Mapped[str | None] = mapped_column(String(300))

    carrier: Mapped["CarrierProfile | None"] = relationship(back_populates="profile")


class CarrierProfile(Base):
    """What a carrier fills in through the 4-step wizard."""

    __tablename__ = "carrier_profiles"

    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"), primary_key=True)
    type: Mapped[CarrierType] = mapped_column(str_enum(CarrierType), default=CarrierType.INDIVIDUAL)
    display_name: Mapped[str | None] = mapped_column(String(150))
    company_id_number: Mapped[str | None] = mapped_column(String(20))
    company_verified: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    base_city: Mapped[str | None] = mapped_column(String(100))
    base_lat: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    base_lng: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    radius_km: Mapped[int | None] = mapped_column(Integer)
    services: Mapped[list[str]] = mapped_column(ARRAY(String), default=list, server_default="{}")
    # New rides in the area also by mail, not only in the bell
    ride_mails: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    # Last finished wizard step (0-4), so the carrier can continue where they stopped
    setup_step: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    profile: Mapped[Profile] = relationship(back_populates="carrier")
    vehicles: Mapped[list["Vehicle"]] = relationship(back_populates="carrier", cascade="all, delete-orphan")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(primary_key=True)
    carrier_id: Mapped[str] = mapped_column(ForeignKey("carrier_profiles.user_id", ondelete="CASCADE"), index=True)
    type: Mapped[VehicleType] = mapped_column(str_enum(VehicleType))
    # What the carrier calls it, e.g. "Mercedes Sprinter"
    name: Mapped[str | None] = mapped_column(String(80))
    image: Mapped[str | None] = mapped_column(String(300))
    payload_kg: Mapped[int] = mapped_column(Integer)
    volume_m3: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    length_cm: Mapped[int | None] = mapped_column(Integer)
    width_cm: Mapped[int | None] = mapped_column(Integer)
    height_cm: Mapped[int | None] = mapped_column(Integer)
    has_lift: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Set by the carrier; without it the cost estimate uses a typical value for the type
    fuel_l_per_100km: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))

    carrier: Mapped[CarrierProfile] = relationship(back_populates="vehicles")


class EmptyTrip(Base):
    """A drive the carrier makes anyway with an empty vehicle, usually the way home after a job."""

    __tablename__ = "empty_trips"

    id: Mapped[int] = mapped_column(primary_key=True)
    carrier_id: Mapped[str] = mapped_column(ForeignKey("carrier_profiles.user_id", ondelete="CASCADE"), index=True)
    from_city: Mapped[str] = mapped_column(String(100))
    from_lat: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    from_lng: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    to_city: Mapped[str] = mapped_column(String(100))
    to_lat: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    to_lng: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    date_from: Mapped[date] = mapped_column(Date)
    date_to: Mapped[date | None] = mapped_column(Date)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class TransportRequest(Base):
    """A customer's transport request ("zahtjev")."""

    __tablename__ = "requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"), index=True)
    category: Mapped[RequestCategory] = mapped_column(str_enum(RequestCategory))
    cargo: Mapped[str] = mapped_column(Text)
    pickup_city: Mapped[str] = mapped_column(String(100))
    dropoff_city: Mapped[str] = mapped_column(String(100))
    # Known towns come with coordinates; a typed-in place has none and is not matched by distance
    pickup_lat: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    pickup_lng: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    dropoff_lat: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    dropoff_lng: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    transport_date: Mapped[date] = mapped_column(Date)
    # Optional end of the window in which the transport can happen
    transport_date_to: Mapped[date | None] = mapped_column(Date)
    # Optional details that help carriers price it
    size: Mapped[RequestSize | None] = mapped_column(str_enum(RequestSize))
    weight_kg: Mapped[int | None] = mapped_column(Integer)
    budget_km: Mapped[int | None] = mapped_column(Integer)
    # 0 = ground floor; elevator None = not said
    pickup_floor: Mapped[int | None] = mapped_column(Integer)
    pickup_elevator: Mapped[bool | None] = mapped_column(Boolean)
    dropoff_floor: Mapped[int | None] = mapped_column(Integer)
    dropoff_elevator: Mapped[bool | None] = mapped_column(Boolean)
    # The customer wants the carrier to carry and load, not just drive
    needs_help: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Shown first to carriers and marked in their notifications
    urgent: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Auction: until this moment carriers see the lowest price and may go under it; null = ordinary offers.
    # In an auction budget_km is the starting price, offers must be below it
    auction_ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # URLs of our own uploads (/api/request-photos/...), at most MAX_PHOTOS
    photos: Mapped[list[str]] = mapped_column(ARRAY(String), default=list, server_default="{}")
    # Private request sent from a carrier's profile: only this carrier sees it and can offer
    target_carrier_id: Mapped[str | None] = mapped_column(ForeignKey("carrier_profiles.user_id", ondelete="SET NULL"), index=True)
    status: Mapped[RequestStatus] = mapped_column(
        str_enum(RequestStatus), default=RequestStatus.OPEN, server_default=RequestStatus.OPEN.value
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Offer(Base):
    """A carrier's price for a request. The customer accepts one; the others are rejected."""

    __tablename__ = "offers"
    __table_args__ = (
        # One offer per carrier per request; a withdrawn one cannot be sent again
        UniqueConstraint("request_id", "carrier_id"),
        # At most one accepted offer per request, even if two accepts run at the same moment
        Index("uq_offers_one_accepted", "request_id", unique=True, postgresql_where=text("status = 'accepted'")),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(ForeignKey("requests.id", ondelete="CASCADE"), index=True)
    carrier_id: Mapped[str] = mapped_column(ForeignKey("carrier_profiles.user_id", ondelete="CASCADE"), index=True)
    vehicle_id: Mapped[int | None] = mapped_column(ForeignKey("vehicles.id", ondelete="SET NULL"))
    # Whole convertible marks (KM)
    price_km: Mapped[int] = mapped_column(Integer)
    message: Mapped[str | None] = mapped_column(Text)
    status: Mapped[OfferStatus] = mapped_column(
        str_enum(OfferStatus), default=OfferStatus.PENDING, server_default=OfferStatus.PENDING.value
    )
    # Set when both sides confirm a proposal; price_km then holds the agreed price
    agreed_date: Mapped[date | None] = mapped_column(Date)
    # Tracking: the last step the carrier marked, and where their phone was last seen while driving
    stage: Mapped[TrackingStage | None] = mapped_column(str_enum(TrackingStage))
    last_lat: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    last_lng: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # The vehicle is standing still: what happened and since when; empty again once it drives on
    problem: Mapped[RoadProblem | None] = mapped_column(str_enum(RoadProblem))
    problem_note: Mapped[str | None] = mapped_column(Text)
    problem_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Until when each side has read the conversation
    customer_read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    carrier_read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    request: Mapped[TransportRequest] = relationship()
    carrier: Mapped[CarrierProfile] = relationship()
    vehicle: Mapped[Vehicle | None] = relationship()


class TrackingEvent(Base):
    """When the carrier marked a step of an agreed job: the timeline the customer sees."""

    __tablename__ = "tracking_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    offer_id: Mapped[int] = mapped_column(ForeignKey("offers.id", ondelete="CASCADE"), index=True)
    stage: Mapped[TrackingStage] = mapped_column(str_enum(TrackingStage))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Message(Base):
    """One line in the conversation between the customer and the carrier of an offer."""

    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    offer_id: Mapped[int] = mapped_column(ForeignKey("offers.id", ondelete="CASCADE"), index=True)
    # Who wrote it, or whose action a system line describes; null for what the app does by itself
    sender_id: Mapped[str | None] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"))
    kind: Mapped[MessageKind] = mapped_column(str_enum(MessageKind), default=MessageKind.TEXT)
    body: Mapped[str | None] = mapped_column(Text)
    # System lines only: the same in English
    body_en: Mapped[str | None] = mapped_column(Text)
    # Proposal only
    price_km: Mapped[int | None] = mapped_column(Integer)
    transport_date: Mapped[date | None] = mapped_column(Date)
    proposal_status: Mapped[ProposalStatus | None] = mapped_column(str_enum(ProposalStatus))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)

    offer: Mapped[Offer] = relationship()


class Review(Base):
    """One side's word on an agreed job: did it happen, and a rating of the other side."""

    __tablename__ = "reviews"
    __table_args__ = (UniqueConstraint("offer_id", "author_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    offer_id: Mapped[int] = mapped_column(ForeignKey("offers.id", ondelete="CASCADE"), index=True)
    author_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"))
    subject_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"), index=True)
    happened: Mapped[bool] = mapped_column(Boolean)
    # 1-5; none when the job did not happen
    rating: Mapped[int | None] = mapped_column(Integer)
    comment: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    offer: Mapped[Offer] = relationship()


class FuelPrice(Base):
    """Average fuel price in BiH for one day, copied from a public source (see scripts/fetch_fuel_prices.py)."""

    __tablename__ = "fuel_prices"
    __table_args__ = (UniqueConstraint("day", "fuel"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    day: Mapped[date] = mapped_column(Date, index=True)
    # diesel, petrol95, petrol98, lpg
    fuel: Mapped[str] = mapped_column(String(20))
    price_km: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    source_url: Mapped[str] = mapped_column(String(300))
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Notification(Base):
    """One line in the bell; the same text also goes out as a mail."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"), index=True)
    # new_ride, offer_new, outbid, tracking, private_request, proposal, agreed, offer_rejected, tomorrow, rate_job, review, report, report_message, report_closed
    kind: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str | None] = mapped_column(Text)
    link: Mapped[str] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Report(Base):
    """A user tells the admin about another user: from their profile, a request or a conversation."""

    __tablename__ = "reports"
    __table_args__ = (
        # One open report per pair, even if the form is sent twice at the same moment
        Index("uq_reports_one_open", "reporter_id", "subject_id", unique=True, postgresql_where=text("status = 'open'")),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    reporter_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"))
    subject_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"), index=True)
    # Where it was sent from; both empty for a report from the carrier's profile
    request_id: Mapped[int | None] = mapped_column(ForeignKey("requests.id", ondelete="SET NULL"))
    offer_id: Mapped[int | None] = mapped_column(ForeignKey("offers.id", ondelete="SET NULL"))
    reason: Mapped[ReportReason] = mapped_column(str_enum(ReportReason))
    details: Mapped[str] = mapped_column(Text)
    status: Mapped[ReportStatus] = mapped_column(
        str_enum(ReportStatus), default=ReportStatus.OPEN, server_default=ReportStatus.OPEN.value
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    request: Mapped[TransportRequest | None] = relationship()


class ReportMessage(Base):
    """The admin's conversation about a report. Each of the two people has their own; neither sees the other's."""

    __tablename__ = "report_messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"), index=True)
    # Whose conversation it is: the reporter's or the reported person's
    person_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"))
    from_admin: Mapped[bool] = mapped_column(Boolean)
    # May be empty when there are photos
    body: Mapped[str] = mapped_column(Text)
    # Evidence: URLs of our own uploads (/api/report-photos/...)
    photos: Mapped[list[str]] = mapped_column(ARRAY(String), default=list, server_default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class RateEvent(Base):
    """One counted action (offer, message...) for the limits in app/limits.py."""

    __tablename__ = "rate_events"
    __table_args__ = (Index("ix_rate_events_user_action_time", "user_id", "action", "created_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"))
    action: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PushDevice(Base):
    """A browser or installed app that shows the user's notifications also while LogistiX is closed (app/push.py)."""

    __tablename__ = "push_devices"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"), index=True)
    # The browser's address at its push service
    endpoint: Mapped[str] = mapped_column(Text, unique=True)
    p256dh: Mapped[str] = mapped_column(String(100))
    auth: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
