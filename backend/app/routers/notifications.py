from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.db import get_db
from app.models import Notification
from app.schemas import NotificationList

router = APIRouter(prefix="/me/notifications", tags=["notifications"])


@router.get("", response_model=NotificationList)
def my_notifications(user: AuthUser, db: Session = Depends(get_db), limit: int = 20):
    """The newest notifications and how many are unread, for the bell."""
    items = db.scalars(
        select(Notification).where(Notification.user_id == user.id).order_by(Notification.created_at.desc(), Notification.id.desc()).limit(min(limit, 50))
    ).all()
    unread = db.scalar(select(func.count()).where(Notification.user_id == user.id, Notification.read_at.is_(None))) or 0
    return NotificationList(items=items, unread=unread)


@router.post("/read", status_code=status.HTTP_204_NO_CONTENT)
def read_all(user: AuthUser, db: Session = Depends(get_db)):
    db.execute(update(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def read_one(notification_id: int, user: AuthUser, db: Session = Depends(get_db)):
    notification = db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Obavještenje ne postoji.")
    notification.read_at = notification.read_at or datetime.now(timezone.utc)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
