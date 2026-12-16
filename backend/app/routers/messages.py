"""Conversation on an offer and the agreement both sides confirm.

Either side proposes a price and a day inside the request's window; the other side confirms or
declines, or proposes something else. Until then the first side waits. Once one is confirmed the offer is accepted at
that price and day, the other offers are rejected and the request is agreed.
"""

from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, or_, select, update
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app import limits
from app.auth import AuthUser
from app.chat import day, system_message
from app.db import get_db
from app.models import Message, MessageKind, Offer, OfferStatus, ProposalStatus, RequestStatus, TransportRequest
from app.notify import notify
from app.routers.offers import get_offer, get_request, is_still_open, load_offers, offers_out
from app.users import DELETED_ID, auth_users, first_name
from app.schemas import ConversationOut, MessageIn, MessageOut, OfferOut, ProposalIn, ThreadOut, UnreadOut

router = APIRouter(tags=["messages"])

WRITABLE = (OfferStatus.PENDING, OfferStatus.ACCEPTED)


def is_customer(offer: Offer, user_id: str) -> bool:
    return offer.request.customer_id == user_id


def other_side(offer: Offer, user_id: str) -> str:
    return offer.carrier_id if is_customer(offer, user_id) else offer.request.customer_id


def own_offer(db: Session, offer_id: int, user_id: str) -> Offer:
    """An offer the user is one side of; to anyone else it does not exist."""
    offer = get_offer(db, offer_id)
    if user_id not in (offer.carrier_id, offer.request.customer_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Razgovor ne postoji.")
    return offer


def other_names(db: Session, offers: list[Offer], viewer_id: str) -> dict[int, str]:
    """Per offer: the carrier's name for the customer, the customer's first name for the carrier."""
    users = auth_users(db, [o.request.customer_id for o in offers])
    return {
        o.id: (o.carrier.display_name or "Prevoznik")
        if is_customer(o, viewer_id)
        else first_name(users[o.request.customer_id])
        for o in offers
    }


def window(request: TransportRequest) -> tuple[date, date]:
    """Days a proposal may name: the request's days, from today on."""
    return max(request.transport_date, date.today()), request.transport_date_to or request.transport_date


def waiting_proposal(db: Session, offer_id: int) -> Message | None:
    return db.scalar(select(Message).where(Message.offer_id == offer_id, Message.proposal_status == ProposalStatus.PENDING))


def message_out(message: Message, viewer_id: str) -> MessageOut:
    return MessageOut.model_validate(message).model_copy(update={"mine": message.sender_id == viewer_id})


def unread_counts(db: Session, user_id: str) -> dict[int, int]:
    """Per offer, the messages the user has not read yet (their own do not count); offers without any are left out."""
    read_at = case((TransportRequest.customer_id == user_id, Offer.customer_read_at), else_=Offer.carrier_read_at)
    query = (
        select(Message.offer_id, func.count())
        .join(Offer, Offer.id == Message.offer_id)
        .join(TransportRequest, TransportRequest.id == Offer.request_id)
        .where(
            or_(Offer.carrier_id == user_id, TransportRequest.customer_id == user_id),
            or_(Message.sender_id.is_(None), Message.sender_id != user_id),
            or_(read_at.is_(None), Message.created_at > read_at),
        )
        .group_by(Message.offer_id)
    )
    return {offer_id: count for offer_id, count in db.execute(query)}


def my_offers(db: Session, user_id: str) -> list[Offer]:
    query = load_offers().join(Offer.request).where(or_(Offer.carrier_id == user_id, TransportRequest.customer_id == user_id))
    return list(db.scalars(query))


@router.get("/me/conversations", response_model=list[ConversationOut])
def conversations(user: AuthUser, db: Session = Depends(get_db)):
    """Every conversation of the user, the latest activity first."""
    offers = my_offers(db, user.id)
    if not offers:
        return []
    latest = {
        m.offer_id: m
        for m in db.scalars(
            select(Message)
            .where(Message.offer_id.in_([o.id for o in offers]))
            .ext(distinct_on(Message.offer_id))
            .order_by(Message.offer_id, Message.created_at.desc(), Message.id.desc())
        )
    }
    names = other_names(db, offers, user.id)
    waiting = unread_counts(db, user.id)
    result = [
        ConversationOut(
            offer=out,
            as_customer=is_customer(o, user.id),
            other_name=names[o.id],
            last_message=message_out(latest[o.id], user.id) if o.id in latest else None,
            unread=waiting.get(o.id, 0),
        )
        for o, out in zip(offers, offers_out(db, offers, user.id))
    ]
    return sorted(result, key=lambda c: c.last_message.created_at if c.last_message else c.offer.created_at, reverse=True)


@router.get("/me/unread", response_model=UnreadOut)
def unread(user: AuthUser, db: Session = Depends(get_db)):
    return UnreadOut(count=sum(unread_counts(db, user.id).values()))


@router.get("/offers/{offer_id}/messages", response_model=ThreadOut)
def thread(offer_id: int, user: AuthUser, db: Session = Depends(get_db)):
    """The conversation; opening it marks everything in it as read."""
    offer = own_offer(db, offer_id, user.id)
    messages = db.scalars(select(Message).where(Message.offer_id == offer.id).order_by(Message.created_at, Message.id)).all()
    now = datetime.now(timezone.utc)
    if is_customer(offer, user.id):
        offer.customer_read_at = now
    else:
        offer.carrier_read_at = now
    db.commit()
    first, last = window(offer.request)
    out = offers_out(db, [offer], user.id)[0]
    return ThreadOut(
        offer=out,
        as_customer=is_customer(offer, user.id),
        other_name=out.carrier.display_name if is_customer(offer, user.id) else other_names(db, [offer], user.id)[offer.id],
        messages=[message_out(m, user.id) for m in messages],
        can_write=offer.status in WRITABLE and other_side(offer, user.id) != DELETED_ID,
        can_propose=offer.status == OfferStatus.PENDING
        and is_still_open(offer.request)
        and not any(m.proposal_status == ProposalStatus.PENDING and m.sender_id == user.id for m in messages),
        date_from=first,
        date_to=last,
    )


@router.post("/offers/{offer_id}/messages", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
def send_message(offer_id: int, data: MessageIn, user: AuthUser, db: Session = Depends(get_db)):
    offer = own_offer(db, offer_id, user.id)
    if offer.status not in WRITABLE or other_side(offer, user.id) == DELETED_ID:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ovaj razgovor je zatvoren.")
    limits.check(db, user.id, "message")
    message = Message(offer_id=offer.id, sender_id=user.id, body=data.body.strip())
    db.add(message)
    db.commit()
    return message_out(message, user.id)


@router.post("/offers/{offer_id}/proposals", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
def propose(offer_id: int, data: ProposalIn, user: AuthUser, db: Session = Depends(get_db)):
    """Propose a price and a day, then wait for the answer. Proposing back counts as an answer and replaces the waiting one."""
    offer = own_offer(db, offer_id, user.id)
    # Locked, so a double click sends one proposal
    get_request(db, offer.request_id, lock=True)
    db.refresh(offer)
    if offer.status != OfferStatus.PENDING or not is_still_open(offer.request):
        raise HTTPException(status.HTTP_409_CONFLICT, "Za ovu ponudu se više ne može dogovarati.")
    waiting = waiting_proposal(db, offer.id)
    if waiting is not None and waiting.sender_id == user.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Tvoj prijedlog čeka odgovor druge strane.")
    first, last = window(offer.request)
    if not first <= data.transport_date <= last:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Datum mora biti između {day(first)} i {day(last)}")
    limits.check(db, user.id, "proposal")
    db.execute(
        update(Message)
        .where(Message.offer_id == offer.id, Message.proposal_status == ProposalStatus.PENDING)
        .values(proposal_status=ProposalStatus.SUPERSEDED)
        .execution_options(synchronize_session="fetch")
    )
    proposal = Message(
        offer_id=offer.id,
        sender_id=user.id,
        kind=MessageKind.PROPOSAL,
        price_km=data.price_km,
        transport_date=data.transport_date,
        proposal_status=ProposalStatus.PENDING,
    )
    db.add(proposal)
    notify(db, other_side(offer, user.id), "proposal", f"Novi prijedlog: {data.price_km} KM, {day(data.transport_date)}", f"/dashboard/poruke/{offer.id}",
           f"{offer.request.pickup_city} → {offer.request.dropoff_city}. Potvrdi ili predloži drugo.")
    db.commit()
    return message_out(proposal, user.id)


def answerable(db: Session, message_id: int, user_id: str) -> Message:
    """A waiting proposal from the other side of one of the user's conversations."""
    proposal = db.get(Message, message_id)
    if proposal is None or proposal.kind != MessageKind.PROPOSAL:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prijedlog ne postoji.")
    own_offer(db, proposal.offer_id, user_id)
    if proposal.sender_id == user_id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Svoj prijedlog potvrđuje druga strana.")
    if proposal.proposal_status != ProposalStatus.PENDING:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ovaj prijedlog više ne važi.")
    return proposal


@router.post("/messages/{message_id}/accept", response_model=OfferOut)
def accept_proposal(message_id: int, user: AuthUser, db: Session = Depends(get_db)):
    """Both sides agree: the offer is accepted at the proposed price and day."""
    proposal = answerable(db, message_id, user.id)
    offer = get_offer(db, proposal.offer_id)
    # Locked, so a second confirmation (or a cancel) at the same moment waits and then sees "agreed"
    get_request(db, offer.request_id, lock=True)
    db.refresh(offer)
    db.refresh(proposal)
    if proposal.proposal_status != ProposalStatus.PENDING or offer.status != OfferStatus.PENDING or not is_still_open(offer.request):
        raise HTTPException(status.HTTP_409_CONFLICT, "Za ovu ponudu se više ne može dogovarati.")

    proposal.proposal_status = ProposalStatus.ACCEPTED
    offer.status = OfferStatus.ACCEPTED
    offer.price_km = proposal.price_km
    offer.agreed_date = proposal.transport_date
    offer.request.status = RequestStatus.AGREED
    system_message(db, offer.id, f"Dogovoreno: {proposal.price_km} KM, {day(proposal.transport_date)}", user.id)
    route = f"{offer.request.pickup_city} → {offer.request.dropoff_city}"
    notify(db, proposal.sender_id, "agreed", f"Dogovoreno: {proposal.price_km} KM, {day(proposal.transport_date)}", f"/dashboard/poruke/{offer.id}",
           f"{route}. Kontakt druge strane je sad vidljiv.")
    others = db.scalars(select(Offer).where(Offer.request_id == offer.request_id, Offer.id != offer.id, Offer.status == OfferStatus.PENDING))
    for other in others:
        other.status = OfferStatus.REJECTED
        system_message(db, other.id, "Korisnik je izabrao drugog prevoznika.")
        notify(db, other.carrier_id, "offer_rejected", "Korisnik je izabrao drugog prevoznika", f"/dashboard/ture/{offer.request_id}", f"{route}.")
    # The accepted proposal must be in the database before the update below looks for waiting ones
    db.flush()
    db.execute(
        update(Message)
        .where(Message.offer_id.in_(select(Offer.id).where(Offer.request_id == offer.request_id)), Message.proposal_status == ProposalStatus.PENDING)
        .values(proposal_status=ProposalStatus.SUPERSEDED)
        .execution_options(synchronize_session="fetch")
    )
    db.commit()
    return offers_out(db, [get_offer(db, offer.id)], user.id)[0]


@router.post("/messages/{message_id}/decline", response_model=MessageOut)
def decline_proposal(message_id: int, user: AuthUser, db: Session = Depends(get_db)):
    proposal = answerable(db, message_id, user.id)
    proposal.proposal_status = ProposalStatus.DECLINED
    db.commit()
    return message_out(proposal, user.id)
