"""Lines the app writes into an offer's conversation when something happens."""

from sqlalchemy.orm import Session

from app.i18n import T, tr
from app.models import Message, MessageKind, TransportRequest


def days(request: TransportRequest) -> T:
    """One day, or the first and last day of the request's window."""
    last = request.transport_date_to
    if last and last != request.transport_date:
        return T("{first} – {last}", first=request.transport_date, last=last)
    return T("{first}", first=request.transport_date)


def system_message(db: Session, offer_id: int, body: T | str, actor_id: str | None = None) -> None:
    """`actor_id`: whose action it describes, so it is not "new" for them. Kept in both languages: each side reads its own."""
    db.add(Message(offer_id=offer_id, sender_id=actor_id, kind=MessageKind.SYSTEM, body=tr(body, "sr"), body_en=tr(body, "en")))
