from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, Profile, Role
from app.schemas import ProfileOut, ProfileUpdate, RoleIn

router = APIRouter(prefix="/me", tags=["me"])


@router.get("/profile", response_model=ProfileOut)
def get_profile(user: AuthUser, db: Session = Depends(get_db)):
    profile = db.get(Profile, user.id)
    if profile is None:
        # 404 tells the frontend: this user has not picked a role yet
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil još nije napravljen.")
    return profile


@router.post("/role", response_model=ProfileOut, status_code=status.HTTP_201_CREATED)
def choose_role(data: RoleIn, user: AuthUser, db: Session = Depends(get_db)):
    """First screen after the first sign-in: customer or carrier. Chosen once."""
    if db.get(Profile, user.id) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Uloga je već izabrana.")

    profile = Profile(user_id=user.id, role=data.role)
    db.add(profile)
    if data.role == Role.CARRIER:
        db.add(CarrierProfile(user_id=user.id))
    db.commit()
    db.refresh(profile)
    return profile


@router.patch("/profile", response_model=ProfileOut)
def update_profile(data: ProfileUpdate, user: AuthUser, db: Session = Depends(get_db)):
    profile = db.get(Profile, user.id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil još nije napravljen.")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile
