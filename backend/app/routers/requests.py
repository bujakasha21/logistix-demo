from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.db import get_db
from app.models import Profile, Role, TransportRequest
from app.schemas import RequestCreate, RequestOut

router = APIRouter(prefix="/requests", tags=["requests"])


def require_customer(user: AuthUser, db: Session) -> Profile:
    profile = db.get(Profile, user.id)
    if profile is None or profile.role != Role.CUSTOMER:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo korisnici mogu objavljivati zahtjeve.")
    return profile


@router.get("/mine", response_model=list[RequestOut])
def my_requests(user: AuthUser, db: Session = Depends(get_db)):
    query = (
        select(TransportRequest)
        .where(TransportRequest.customer_id == user.id)
        .order_by(TransportRequest.created_at.desc())
    )
    return db.scalars(query).all()


@router.post("", response_model=RequestOut, status_code=status.HTTP_201_CREATED)
def create_request(data: RequestCreate, user: AuthUser, db: Session = Depends(get_db)):
    require_customer(user, db)
    request = TransportRequest(customer_id=user.id, **data.model_dump())
    db.add(request)
    db.commit()
    db.refresh(request)
    return request
