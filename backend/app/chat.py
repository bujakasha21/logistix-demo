"""Lines the app writes into an offer's conversation when something happens."""

from datetime import date

from sqlalchemy.orm import Session

from app.models import Message, MessageKind, TransportRequest


def day(value: date) -> str:
    """2026-12-20 -> 20.12.2026."""
    return value.strftime("%d.%m.%Y.")


def days(request: TransportRequest) -> str:
    """One day, or the first and last day of the request's window."""
    last = request.transport_date_to
    return day(request.transport_date) + (f" – {day(last)}" if last and last != request.transport_date else "")


def system_message(db: Session, offer_id: int, body: str, actor_id: str | None = None) -> None:
    """`actor_id`: whose action it describes, so it is not "new" for them."""
    db.add(Message(offer_id=offer_id, sender_id=actor_id, kind=MessageKind.SYSTEM, body=body))
