from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.db import get_db
from app.deletion import delete_account, my_jobs, waiting_until
from app.i18n import asked
from app.models import CarrierProfile, Profile, RequestStatus, Role, TransportRequest, Vehicle
from app.schemas import DeletedFiles, DeletionStatus, MyStats, ProfileOut, ProfileUpdate, RoleIn

router = APIRouter(prefix="/me", tags=["me"])


def profile_out(db: Session, profile: Profile) -> ProfileOut:
    # Shows the Administracija link only when both admin locks are open
    from app.routers.admin import is_admin

    return ProfileOut.model_validate(profile).model_copy(update={"is_admin": is_admin(db, profile)})


@router.get("/profile", response_model=ProfileOut)
def get_profile(user: AuthUser, db: Session = Depends(get_db)):
    profile = db.get(Profile, user.id)
    if profile is None:
        # 404 tells the frontend: this user has not picked a role yet
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil još nije napravljen.")
    # Notifications and mails follow the language the person uses
    if (language := asked()) and language != profile.language:
        profile.language = language
        db.commit()
        db.refresh(profile)
    return profile_out(db, profile)


@router.post("/role", response_model=ProfileOut, status_code=status.HTTP_201_CREATED)
def choose_role(data: RoleIn, user: AuthUser, db: Session = Depends(get_db)):
    """First screen after the first sign-in: customer or carrier. Chosen once."""
    if db.get(Profile, user.id) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Uloga je već izabrana.")

    profile = Profile(user_id=user.id, role=data.role, language=asked() or "sr")
    db.add(profile)
    if data.role == Role.CARRIER:
        db.add(CarrierProfile(user_id=user.id))
    db.commit()
    db.refresh(profile)
    return profile_out(db, profile)


@router.patch("/profile", response_model=ProfileOut)
def update_profile(data: ProfileUpdate, user: AuthUser, db: Session = Depends(get_db)):
    profile = db.get(Profile, user.id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil još nije napravljen.")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile_out(db, profile)


@router.put("/role", response_model=ProfileOut)
def change_role(data: RoleIn, user: AuthUser, db: Session = Depends(get_db)):
    """Switch between customer and carrier. Carrier data is kept, so switching back restores it."""
    profile = db.get(Profile, user.id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil još nije napravljen.")
    profile.role = data.role
    if data.role == Role.CARRIER and db.get(CarrierProfile, user.id) is None:
        db.add(CarrierProfile(user_id=user.id))
    db.commit()
    db.refresh(profile)
    return profile_out(db, profile)


@router.get("/stats", response_model=MyStats)
def my_stats(user: AuthUser, db: Session = Depends(get_db)):
    done = [RequestStatus.COMPLETED, RequestStatus.RATED]
    mine = TransportRequest.customer_id == user.id
    count = lambda *where: db.scalar(select(func.count()).select_from(TransportRequest).where(*where)) or 0
    return MyStats(
        requests_total=count(mine),
        requests_open=count(mine, TransportRequest.status.in_([RequestStatus.OPEN, RequestStatus.HAS_OFFERS])),
        # Carrier jobs come with offers; until then only the customer's own finished requests count
        completed_jobs=count(mine, TransportRequest.status.in_(done)),
        vehicles=db.scalar(select(func.count()).select_from(Vehicle).where(Vehicle.carrier_id == user.id)) or 0,
    )


@router.get("/deletion", response_model=DeletionStatus)
def deletion_status(user: AuthUser, db: Session = Depends(get_db)):
    return DeletionStatus(waiting_until=waiting_until(my_jobs(db, user.id)))


@router.delete("", response_model=DeletedFiles)
def delete_me(user: AuthUser, db: Session = Depends(get_db)):
    """Everything we keep about the user, except the sign-in itself: Better Auth removes that right after."""
    return delete_account(db, user.id)
