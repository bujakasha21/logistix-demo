from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import settings

# On Vercel every request may run in a fresh function, so connections are not kept open between
# requests (NullPool); the hosted database (Neon) pools them on its side.
engine = create_engine(settings.sqlalchemy_url, poolclass=NullPool if settings.serverless else None)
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
