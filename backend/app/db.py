from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

# A Vercel function serves many requests but may be frozen in between, and its connections die meanwhile:
# keep them for a minute at most and check each one before use. Neon's own pooler may hand every
# transaction a different connection, so prepared statements are off.
SERVERLESS = {
    "pool_size": 5,
    "pool_recycle": 60,
    "pool_pre_ping": True,
    "pool_use_lifo": True,
    "connect_args": {"prepare_threshold": None, "connect_timeout": 10, "tcp_user_timeout": 3000},
}
engine = create_engine(settings.sqlalchemy_url, **(SERVERLESS if settings.serverless else {}))
SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
