from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import CarrierProfile, RequestStatus, TransportRequest
from app.schemas import PublicStats

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/public", response_model=PublicStats)
def public_stats(db: Session = Depends(get_db)):
    """Real numbers only. The home page hides the section while they are 0."""
    # A carrier counts once the wizard is finished
    carriers = db.scalar(select(func.count()).where(CarrierProfile.setup_step >= 4)) or 0
    completed = db.scalar(
        select(func.count()).where(
            TransportRequest.status.in_([RequestStatus.COMPLETED, RequestStatus.RATED])
        )
    ) or 0
    cities = db.scalar(
        select(func.count(func.distinct(CarrierProfile.base_city))).where(CarrierProfile.setup_step >= 4)
    ) or 0
    return PublicStats(carriers=carriers, completed_jobs=completed, cities=cities)
