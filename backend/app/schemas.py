from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models import RequestCategory, RequestStatus, Role


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Profile ---

class ProfileOut(ORMModel):
    user_id: str
    role: Role
    phone: str | None
    city: str | None
    created_at: datetime


class RoleIn(BaseModel):
    role: Role


class ProfileUpdate(BaseModel):
    phone: str | None = Field(default=None, max_length=32)
    city: str | None = Field(default=None, max_length=100)


# --- Transport requests ---

class RequestCreate(BaseModel):
    category: RequestCategory
    cargo: str = Field(min_length=2, max_length=2000)
    pickup_city: str = Field(min_length=2, max_length=100)
    dropoff_city: str = Field(min_length=2, max_length=100)
    transport_date: date


class RequestOut(ORMModel):
    id: int
    category: RequestCategory
    cargo: str
    pickup_city: str
    dropoff_city: str
    transport_date: date
    status: RequestStatus
    created_at: datetime


# --- Public stats for the home page ---

class PublicStats(BaseModel):
    carriers: int
    completed_jobs: int
    cities: int
