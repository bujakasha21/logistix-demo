"""How often one account may do something. Counted in the database, so it holds across
restarts and several API processes. Only actions that went through count: the row is part of
the same transaction, so a failed request leaves nothing behind."""

from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models import RateEvent

# action: (max, window in seconds)
LIMITS: dict[str, tuple[int, int]] = {
    "offer": (30, 60 * 60),  # sending or changing offers
    "proposal": (20, 60 * 60),  # price and day proposals
    "message": (60, 10 * 60),
    "request": (20, 24 * 60 * 60),  # new transport requests
    "trip": (20, 24 * 60 * 60),  # announced empty drives
    "problem": (10, 60 * 60),  # standing still on the road; each one mails the customer
    "report": (10, 24 * 60 * 60),  # reports to the admin
    "report_message": (30, 60 * 60),  # answers to the admin about a report
}


def check(db: Session, user_id: str, action: str) -> None:
    """Count this action, or 429 if the account already did it too often."""
    limit, seconds = LIMITS[action]
    since = func.now() - timedelta(seconds=seconds)
    done = db.scalar(
        select(func.count()).select_from(RateEvent).where(
            RateEvent.user_id == user_id, RateEvent.action == action, RateEvent.created_at > since
        )
    )
    if done >= limit:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Previše pokušaja u kratkom vremenu. Pokušaj ponovo malo kasnije.")
    # Old rows are of no use any more; the longest window is one day
    db.execute(delete(RateEvent).where(RateEvent.user_id == user_id, RateEvent.created_at < func.now() - timedelta(days=1)))
    db.add(RateEvent(user_id=user_id, action=action))
