"""Once a day: the day before an agreed transport both sides are reminded of it, and the day after they are asked to rate it.

A reminder counts as sent when its row is in the bell, so running this again sends nothing twice.
"""

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.i18n import T
from app.models import Notification, Offer, OfferStatus, Profile, Review
from app.notify import Mail, notify
from app.routers.messages import is_customer, other_names, other_side
from app.routers.offers import load_offers
from app.users import DELETED_ID

# After a pause in the daily runs, jobs older than this are left alone
RATE_WITHIN_DAYS = 7

LOCK = 20261216


def send(db: Session) -> int:
    """Returns how many reminders were written."""
    # Two runs at the same moment would not see each other's rows; the second one waits here
    db.execute(select(func.pg_advisory_xact_lock(LOCK)))
    today = date.today()
    offers = db.scalars(
        load_offers().where(
            Offer.status == OfferStatus.ACCEPTED,
            Offer.agreed_date.between(today - timedelta(days=RATE_WITHIN_DAYS), today + timedelta(days=1)),
            Offer.agreed_date != today,
        )
    ).all()
    ids = {user_id for o in offers for user_id in (o.carrier_id, o.request.customer_id)}
    profiles = {p.user_id: p for p in db.scalars(select(Profile).where(Profile.user_id.in_(ids)))}
    sent = {tuple(row) for row in db.execute(select(Notification.user_id, Notification.link).where(Notification.user_id.in_(ids), Notification.kind.in_(("tomorrow", "rate_job"))))}
    rated = {tuple(row) for row in db.execute(select(Review.author_id, Review.offer_id).where(Review.offer_id.in_([o.id for o in offers])))}

    count = 0
    for offer in offers:
        route = (offer.request.pickup_city, offer.request.dropoff_city)
        way = " → ".join(route)
        for user_id in (offer.request.customer_id, offer.carrier_id):
            other_id = other_side(offer, user_id)
            if DELETED_ID in (user_id, other_id) or profiles[user_id].blocked_at is not None:
                continue
            tomorrow = offer.agreed_date > today
            link = f"/dashboard/poruke/{offer.id}" if tomorrow else f"/dashboard/ocjene?posao={offer.id}"
            if (user_id, link) in sent or (not tomorrow and (user_id, offer.id) in rated):
                continue
            name = other_names(db, [offer], user_id)[offer.id]
            facts = [("Datum", T("{day}", day=offer.agreed_date)), ("Cijena", f"{offer.price_km} KM"), ("Korisnik" if not is_customer(offer, user_id) else "Prevoznik", name)]
            if tomorrow:
                if phone := profiles[other_id].phone:
                    facts.append(("Telefon", phone))
                notify(db, user_id, "tomorrow", "Sutra je dogovoren prevoz", link, T("{route}, {price} KM. Druga strana: {name}.", route=way, price=offer.price_km, name=name),
                       Mail(route=route, facts=facts, text="Provjeri u razgovoru da li ste dogovorili tačno vrijeme i adresu."))
            else:
                notify(db, user_id, "rate_job", "Kako je prošao prevoz?", link, T("{route}. Reci da li je obavljen i ocijeni: {name}.", route=way, name=name),
                       Mail(route=route, facts=facts, text="Reci nam da li je prevoz obavljen i ostavi ocjenu. Druga strana je vidi tek kad i ona ocijeni tebe, ili poslije 14 dana."))
            count += 1
    db.commit()
    return count
