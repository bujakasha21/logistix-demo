from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, Profile, Role
from app.schemas import CarrierCard
from app.users import auth_users

router = APIRouter(prefix="/carriers", tags=["carriers"])


@router.get("", response_model=list[CarrierCard])
def list_carriers(user: AuthUser, db: Session = Depends(get_db), limit: int = 50):
    """Carriers who finished their profile. Phone numbers stay hidden."""
    query = (
        select(CarrierProfile)
        .join(Profile)
        .where(CarrierProfile.setup_step >= 4, Profile.role == Role.CARRIER)
        .options(selectinload(CarrierProfile.vehicles))
        .limit(min(limit, 100))
    )
    carriers = db.scalars(query).all()
    users = auth_users(db, [c.user_id for c in carriers])
    return [
        CarrierCard(
            user_id=c.user_id,
            display_name=c.display_name or users[c.user_id].name,
            type=c.type,
            company_verified=c.company_verified,
            base_city=c.base_city,
            radius_km=c.radius_km,
            services=c.services,
            vehicles=[v.type for v in c.vehicles],
            max_payload_kg=max((v.payload_kg for v in c.vehicles), default=None),
            avatar_url=users[c.user_id].image,
        )
        for c in carriers
    ]
