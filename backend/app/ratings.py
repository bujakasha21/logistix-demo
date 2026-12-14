"""Which ratings are public yet, and the averages built from them."""

from datetime import date, timedelta

from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session, aliased

from app.models import Offer, Review

# A rating shows this many days after the job even if the other side never rated back
BLIND_DAYS = 14


def is_published():
    """SQL condition on Review: the other side rated too, or the blind period is over."""
    other = aliased(Review)
    both_rated = exists().where(other.offer_id == Review.offer_id, other.author_id != Review.author_id)
    expired = select(Offer.agreed_date).where(Offer.id == Review.offer_id).scalar_subquery() < date.today() - timedelta(days=BLIND_DAYS)
    return or_(both_rated, expired)


def rating_stats(db: Session, user_ids: list[str]) -> dict[str, tuple[float, int]]:
    """Per user: (average rating, count) of the published ratings they received."""
    if not user_ids:
        return {}
    rows = db.execute(
        select(Review.subject_id, func.avg(Review.rating), func.count(Review.rating))
        .where(Review.subject_id.in_(set(user_ids)), Review.rating.is_not(None), is_published())
        .group_by(Review.subject_id)
    )
    return {user_id: (round(float(avg), 1), count) for user_id, avg, count in rows}
