"""Ratings after an agreed job.

From the day after the agreed day, each side answers "did the job happen?" and, if it did,
rates the other side 1-5 with an optional comment. A rating is shown to the person it is about
once they have rated back, or BLIND_DAYS after the job.
"""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.auth import AuthUser
from app.chat import system_message
from app.db import get_db
from app.i18n import T, for_reader
from app.models import Offer, OfferStatus, RequestStatus, Review, TransportRequest
from app.notify import notify
from app.ratings import is_published, rating_stats
from app.routers.messages import is_customer, other_names, other_side, own_offer
from app.routers.offers import load_offers, offers_out
from app.schemas import DueReview, MyReviews, ReviewIn, ReviewOut
from app.users import DELETED_ID, auth_users, first_name

router = APIRouter(tags=["reviews"])


def is_due(offer: Offer) -> bool:
    """Agreed, and the agreed day is over."""
    return offer.status == OfferStatus.ACCEPTED and offer.agreed_date is not None and offer.agreed_date < date.today()


@router.get("/me/reviews/due", response_model=list[DueReview])
def due(user: AuthUser, db: Session = Depends(get_db)):
    """Finished jobs the user has not said anything about yet, oldest first."""
    reviewed = select(Review.offer_id).where(Review.author_id == user.id)
    query = (
        load_offers()
        .join(Offer.request)
        .where(
            or_(Offer.carrier_id == user.id, TransportRequest.customer_id == user.id),
            Offer.status == OfferStatus.ACCEPTED,
            Offer.agreed_date < date.today(),
            Offer.id.not_in(reviewed),
            # Nobody is left to rate
            Offer.carrier_id != DELETED_ID,
            TransportRequest.customer_id != DELETED_ID,
        )
        .order_by(Offer.agreed_date)
    )
    offers = list(db.scalars(query))
    names = other_names(db, offers, user.id)
    return [
        DueReview(offer=out, as_customer=is_customer(o, user.id), other_name=names[o.id])
        for o, out in zip(offers, offers_out(db, offers, user.id))
    ]


@router.post("/offers/{offer_id}/review", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def review(offer_id: int, data: ReviewIn, user: AuthUser, db: Session = Depends(get_db)):
    offer = own_offer(db, offer_id, user.id)
    if not is_due(offer):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ocjena je moguća od dana poslije dogovorenog prevoza.")
    if db.scalar(select(Review.id).where(Review.offer_id == offer.id, Review.author_id == user.id)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ovaj posao si već ocijenio.")

    subject = other_side(offer, user.id)
    db.add(Review(offer_id=offer.id, author_id=user.id, subject_id=subject, **data.model_dump()))
    db.flush()

    answers = db.scalars(select(Review).where(Review.offer_id == offer.id)).all()
    if all(r.happened for r in answers):
        offer.request.status = RequestStatus.RATED if len(answers) == 2 else RequestStatus.COMPLETED
    as_customer = is_customer(offer, user.id)
    route = f"{offer.request.pickup_city} → {offer.request.dropoff_city}"
    rated = "Korisnik je ocijenio posao" if as_customer else "Prevoznik je ocijenio posao"
    if len(answers) == 2:
        # Both rated: both ratings are public now
        for side in (user.id, subject):
            notify(db, side, "review", "Ocjene su objavljene", "/dashboard/ocjene", T("Obje strane su ocijenile posao {route}.", route=route))
    else:
        # The score stays hidden until the other side rates too (or 14 days pass)
        notify(db, subject, "review", rated, "/dashboard/ocjene", T("{route}. Ocijeni i ti da vidiš ocjenu.", route=route))
    not_done = "Korisnik kaže da prevoz nije obavljen." if as_customer else "Prevoznik kaže da prevoz nije obavljen."
    system_message(db, offer.id, T("{title}.", title=rated) if data.happened else not_done, user.id)
    db.commit()
    return reviews_out(db, [db.scalar(load_review().where(Review.offer_id == offer.id, Review.author_id == user.id))], user.id)[0]


def load_review():
    return select(Review).options(selectinload(Review.offer).selectinload(Offer.request), selectinload(Review.offer).selectinload(Offer.carrier))


def reviews_out(db: Session, reviews: list[Review], viewer_id: str) -> list[ReviewOut]:
    """`other_name`: the carrier's display name, or the customer's first name."""
    users = auth_users(db, [r.offer.request.customer_id for r in reviews])
    result = []
    for r in reviews:
        other = r.subject_id if r.author_id == viewer_id else r.author_id
        name = (
            for_reader(r.offer.carrier.display_name or "Prevoznik")
            if other == r.offer.carrier_id
            else first_name(users[r.offer.request.customer_id])
        )
        result.append(
            ReviewOut(
                id=r.id,
                offer_id=r.offer_id,
                happened=r.happened,
                rating=r.rating,
                comment=r.comment,
                created_at=r.created_at,
                other_name=name,
                pickup_city=r.offer.request.pickup_city,
                dropoff_city=r.offer.request.dropoff_city,
                agreed_date=r.offer.agreed_date,
            )
        )
    return result


@router.get("/me/reviews", response_model=MyReviews)
def my_reviews(user: AuthUser, db: Session = Depends(get_db)):
    received = db.scalars(load_review().where(Review.subject_id == user.id, is_published()).order_by(Review.created_at.desc())).all()
    hidden = db.scalars(select(Review.id).where(Review.subject_id == user.id, ~is_published())).all()
    given = db.scalars(load_review().where(Review.author_id == user.id).order_by(Review.created_at.desc())).all()
    average, count = rating_stats(db, [user.id]).get(user.id, (None, 0))
    return MyReviews(
        received=reviews_out(db, list(received), user.id),
        given=reviews_out(db, list(given), user.id),
        hidden=len(hidden),
        average=average,
        count=count,
    )
