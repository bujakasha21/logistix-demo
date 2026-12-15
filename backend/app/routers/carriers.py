from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, Offer, OfferStatus, Profile, Review, Role
from app.ratings import is_published, rating_stats
from app.schemas import CarrierCard, CarrierPublic, PublicReview, VehicleOut
from app.users import auth_users

router = APIRouter(prefix="/carriers", tags=["carriers"])


def finished_carriers():
    """Carriers who finished the wizard and still have the carrier role."""
    return (
        select(CarrierProfile)
        .join(Profile)
        .where(CarrierProfile.setup_step >= 4, Profile.role == Role.CARRIER, Profile.blocked_at.is_(None))
        .options(selectinload(CarrierProfile.vehicles))
    )


def card(carrier: CarrierProfile, name: str | None, image: str | None) -> dict:
    return dict(
        user_id=carrier.user_id,
        display_name=carrier.display_name or name or "Prevoznik",
        type=carrier.type,
        company_verified=carrier.company_verified,
        base_city=carrier.base_city,
        radius_km=carrier.radius_km,
        services=carrier.services,
        vehicles=[v.type for v in carrier.vehicles],
        max_payload_kg=max((v.payload_kg for v in carrier.vehicles), default=None),
        avatar_url=image,
    )


@router.get("", response_model=list[CarrierCard])
def list_carriers(user: AuthUser, db: Session = Depends(get_db), limit: int = 50):
    """Carriers who finished their profile. Phone numbers stay hidden."""
    carriers = db.scalars(finished_carriers().limit(min(limit, 100))).all()
    users = auth_users(db, [c.user_id for c in carriers])
    return [CarrierCard(**card(c, users[c.user_id].name, users[c.user_id].image)) for c in carriers]


@router.get("/{carrier_id}", response_model=CarrierPublic)
def carrier_profile(carrier_id: str, user: AuthUser, db: Session = Depends(get_db)):
    """Vehicles, area, jobs done and published ratings of one carrier."""
    carrier = db.scalar(finished_carriers().where(CarrierProfile.user_id == carrier_id))
    if carrier is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prevoznik ne postoji.")

    # A job counts as done once its agreed day has passed, as in the carrier's own analytics
    done = db.scalar(
        select(func.count()).where(Offer.carrier_id == carrier_id, Offer.status == OfferStatus.ACCEPTED, Offer.agreed_date < date.today())
    )
    reviews = db.scalars(
        select(Review)
        .where(Review.subject_id == carrier_id, Review.rating.is_not(None), is_published())
        .options(selectinload(Review.offer).selectinload(Offer.request))
        .order_by(Review.created_at.desc())
        .limit(20)
    ).all()
    users = auth_users(db, [carrier_id, *(r.author_id for r in reviews)])
    average, count = rating_stats(db, [carrier_id]).get(carrier_id, (None, 0))
    return CarrierPublic(
        **card(carrier, users[carrier_id].name, users[carrier_id].image)
        | dict(vehicles=[VehicleOut.model_validate(v) for v in carrier.vehicles]),
        base_lat=carrier.base_lat,
        base_lng=carrier.base_lng,
        member_since=carrier.profile.created_at,
        completed_jobs=done or 0,
        rating=average,
        rating_count=count,
        reviews=[
            PublicReview(
                rating=r.rating,
                comment=r.comment,
                # Customers are shown by first name only, as everywhere else
                author_name=(users[r.author_id].name or "Korisnik").split()[0],
                pickup_city=r.offer.request.pickup_city,
                dropoff_city=r.offer.request.dropoff_city,
                created_at=r.created_at,
            )
            for r in reviews
        ],
    )
