"""Jobs that Vercel calls on a schedule (`crons` in vercel.json).

The address is public, so a job must be safe for anyone to call: it takes no input,
returns nothing private, and does nothing once it has run today.
"""

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app import fuel, reminders
from app.db import get_db

router = APIRouter(prefix="/cron", tags=["cron"])


@router.get("/fuel-prices", status_code=status.HTTP_204_NO_CONTENT)
def fuel_prices(db: Session = Depends(get_db)):
    if not fuel.fetched_today(db):
        try:
            fuel.refresh(db)
        except (httpx.HTTPError, ValueError) as error:
            # Shows up as a failed run in the Vercel log; the dashboard keeps the last prices with their date
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Cijene goriva nisu preuzete.") from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/reminders", status_code=status.HTTP_204_NO_CONTENT)
def job_reminders(db: Session = Depends(get_db)):
    reminders.send(db)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
