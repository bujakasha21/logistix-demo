from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import AuthUser
from app.db import get_db
from app.models import Profile, PushDevice
from app.push import DEVICES, allowed, decode, public_key
from app.schemas import PushDeviceIn, PushEndpoint, PushKey, PushOn

router = APIRouter(prefix="/me/push", tags=["push"])


@router.get("/key", response_model=PushKey)
def key(user: AuthUser):
    """No key: notifications on devices are not set up on this server."""
    return PushKey(key=public_key())


@router.post("", status_code=status.HTTP_204_NO_CONTENT)
def turn_on(data: PushDeviceIn, user: AuthUser, db: Session = Depends(get_db)):
    """This browser gets the user's notifications. If somebody else used it before, it is now this user's."""
    if db.get(Profile, user.id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil još nije napravljen.")
    try:
        keys_ok = len(decode(data.p256dh)) == 65 and len(decode(data.auth)) == 16
    except ValueError:
        keys_ok = False
    if not keys_ok or not allowed(data.endpoint):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Ovaj preglednik ne podržava obavještenja.")
    values = {"user_id": user.id, "p256dh": data.p256dh, "auth": data.auth}
    db.execute(insert(PushDevice).values(endpoint=data.endpoint, **values).on_conflict_do_update(index_elements=["endpoint"], set_=values))
    newest = select(PushDevice.id).where(PushDevice.user_id == user.id).order_by(PushDevice.id.desc()).limit(DEVICES)
    db.execute(delete(PushDevice).where(PushDevice.user_id == user.id, PushDevice.id.not_in(newest)).execution_options(synchronize_session=False))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/check", response_model=PushOn)
def check(data: PushEndpoint, user: AuthUser, db: Session = Depends(get_db)):
    """Whether this browser gets this user's notifications."""
    return PushOn(on=db.scalar(select(PushDevice.id).where(PushDevice.endpoint == data.endpoint, PushDevice.user_id == user.id)) is not None)


@router.post("/off", status_code=status.HTTP_204_NO_CONTENT)
def turn_off(data: PushEndpoint, user: AuthUser, db: Session = Depends(get_db)):
    db.execute(delete(PushDevice).where(PushDevice.endpoint == data.endpoint, PushDevice.user_id == user.id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
