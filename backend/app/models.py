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
    Integer,
    Numeric,
    String,
    Text,
    func,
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
    OTHER = "other"


class RequestStatus(enum.StrEnum):
    OPEN = "open"
    HAS_OFFERS = "has_offers"
    AGREED = "agreed"
    COMPLETED = "completed"
    RATED = "rated"
    CANCELLED = "cancelled"
    EXPIRED = "expired"


class Profile(Base):
    """Data every user has, regardless of role."""

    __tablename__ = "profiles"

    user_id: Mapped[str] = mapped_column(String, primary_key=True)
    role: Mapped[Role] = mapped_column(str_enum(Role))
    phone: Mapped[str | None] = mapped_column(String(32))
    city: Mapped[str | None] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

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
    # Last finished wizard step (0-4), so the carrier can continue where they stopped
    setup_step: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    profile: Mapped[Profile] = relationship(back_populates="carrier")
    vehicles: Mapped[list["Vehicle"]] = relationship(back_populates="carrier", cascade="all, delete-orphan")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(primary_key=True)
    carrier_id: Mapped[str] = mapped_column(ForeignKey("carrier_profiles.user_id", ondelete="CASCADE"), index=True)
    type: Mapped[VehicleType] = mapped_column(str_enum(VehicleType))
    payload_kg: Mapped[int] = mapped_column(Integer)
    volume_m3: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    length_cm: Mapped[int | None] = mapped_column(Integer)
    width_cm: Mapped[int | None] = mapped_column(Integer)
    height_cm: Mapped[int | None] = mapped_column(Integer)
    has_lift: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")

    carrier: Mapped[CarrierProfile] = relationship(back_populates="vehicles")


class TransportRequest(Base):
    """A customer's transport request ("zahtjev")."""

    __tablename__ = "requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("profiles.user_id", ondelete="CASCADE"), index=True)
    category: Mapped[RequestCategory] = mapped_column(str_enum(RequestCategory))
    cargo: Mapped[str] = mapped_column(Text)
    pickup_city: Mapped[str] = mapped_column(String(100))
    dropoff_city: Mapped[str] = mapped_column(String(100))
    transport_date: Mapped[date] = mapped_column(Date)
    status: Mapped[RequestStatus] = mapped_column(
        str_enum(RequestStatus), default=RequestStatus.OPEN, server_default=RequestStatus.OPEN.value
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
