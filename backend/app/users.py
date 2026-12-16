"""Name, e-mail and photo live in Better Auth's "user" table, not in our models."""

from sqlalchemy import text
from sqlalchemy.orm import Session


# Stands in for deleted accounts on the jobs that the other side keeps (app/deletion.py)
DELETED_ID = "deleted-user"


def first_name(user) -> str:
    """Customers are shown to others by first name only."""
    return user.name if user.id == DELETED_ID else (user.name or "Korisnik").split()[0]


def auth_users(db: Session, ids: list[str]) -> dict:
    """id -> row with name, email, image."""
    if not ids:
        return {}
    rows = db.execute(text('SELECT id, name, email, image FROM "user" WHERE id = ANY(:ids)'), {"ids": list(set(ids))})
    return {row.id: row for row in rows}
