from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.db import get_db
from app.models import CarrierProfile, Vehicle
from app.schemas import CarrierProfileOut, CarrierProfileUpdate, VehicleIn, VehicleOut

router = APIRouter(prefix="/me", tags=["carrier"])


def require_carrier(user: AuthUser, db: Session) -> CarrierProfile:
    carrier = db.get(CarrierProfile, user.id)
    if carrier is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Samo prevoznici imaju ovaj profil.")
    return carrier


@router.get("/carrier-profile", response_model=CarrierProfileOut)
def get_carrier_profile(user: AuthUser, db: Session = Depends(get_db)):
    return require_carrier(user, db)


@router.patch("/carrier-profile", response_model=CarrierProfileOut)
def update_carrier_profile(data: CarrierProfileUpdate, user: AuthUser, db: Session = Depends(get_db)):
    carrier = require_carrier(user, db)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(carrier, field, value)
    db.commit()
    db.refresh(carrier)
    return carrier


@router.get("/vehicles", response_model=list[VehicleOut])
def list_vehicles(user: AuthUser, db: Session = Depends(get_db)):
    require_carrier(user, db)
    return db.scalars(select(Vehicle).where(Vehicle.carrier_id == user.id).order_by(Vehicle.id)).all()


@router.post("/vehicles", response_model=VehicleOut, status_code=status.HTTP_201_CREATED)
def add_vehicle(data: VehicleIn, user: AuthUser, db: Session = Depends(get_db)):
    require_carrier(user, db)
    vehicle = Vehicle(carrier_id=user.id, **data.model_dump())
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return vehicle


def own_vehicle(vehicle_id: int, user: AuthUser, db: Session) -> Vehicle:
    require_carrier(user, db)
    vehicle = db.get(Vehicle, vehicle_id)
    # Someone else's vehicle looks the same as a missing one
    if vehicle is None or vehicle.carrier_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vozilo nije pronađeno.")
    return vehicle


@router.put("/vehicles/{vehicle_id}", response_model=VehicleOut)
def update_vehicle(vehicle_id: int, data: VehicleIn, user: AuthUser, db: Session = Depends(get_db)):
    vehicle = own_vehicle(vehicle_id, user, db)
    for field, value in data.model_dump().items():
        setattr(vehicle, field, value)
    db.commit()
    db.refresh(vehicle)
    return vehicle


@router.delete("/vehicles/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(vehicle_id: int, user: AuthUser, db: Session = Depends(get_db)):
    vehicle = own_vehicle(vehicle_id, user, db)
    db.delete(vehicle)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
