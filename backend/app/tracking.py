"""Where an agreed job stands: the steps the carrier marked and the vehicle's last position."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Offer, OfferStatus, TrackingEvent, TrackingStage
from app.schemas import Problem, Tracking, TrackingStep

# While the vehicle is somewhere between the two ends
ON_ROAD = {TrackingStage.STARTED, TrackingStage.LOADED, TrackingStage.ON_THE_WAY}


def tracking_of(db: Session, offers: list[Offer]) -> dict[int, Tracking]:
    """Timeline and last position of the agreed offers among `offers`."""
    agreed = [o for o in offers if o.status == OfferStatus.ACCEPTED]
    if not agreed:
        return {}
    events = db.scalars(
        select(TrackingEvent).where(TrackingEvent.offer_id.in_([o.id for o in agreed])).order_by(TrackingEvent.created_at, TrackingEvent.id)
    ).all()
    result = {o.id: Tracking(steps=[]) for o in agreed}
    for e in events:
        result[e.offer_id].steps.append(TrackingStep(stage=e.stage, at=e.created_at))
    for o in agreed:
        if o.stage in ON_ROAD and o.last_lat is not None:
            result[o.id].lat, result[o.id].lng, result[o.id].seen_at = o.last_lat, o.last_lng, o.last_seen_at
        if o.problem:
            result[o.id].problem = Problem(kind=o.problem, note=o.problem_note, at=o.problem_at)
    return result
