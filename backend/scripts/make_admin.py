"""Give or take admin rights. On purpose not in the app: the first admin has to come from somewhere.

    .venv/bin/python -m scripts.make_admin ana@primjer.ba
    .venv/bin/python -m scripts.make_admin ana@primjer.ba --remove
"""

import argparse

from sqlalchemy import text

from app.config import settings
from app.db import SessionLocal
from app.models import Profile, Role


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("email")
    parser.add_argument("--remove", action="store_true", help="take admin rights away")
    args = parser.parse_args()

    if not args.remove and args.email.lower() not in settings.admins:
        raise SystemExit(f"{args.email} nije u ADMIN_EMAILS (backend/.env). Bez toga oznaka ne otvara ništa.")

    with SessionLocal() as db:
        user_id = db.scalar(text('SELECT id FROM "user" WHERE lower(email) = lower(:email)'), {"email": args.email})
        if user_id is None:
            raise SystemExit(f"Nema korisnika za {args.email}. Prvo se registruj.")
        profile = db.get(Profile, user_id)
        if profile is None:
            # An admin skips the role choice; the role only matters if the rights are taken away
            profile = Profile(user_id=user_id, role=Role.CUSTOMER)
            db.add(profile)
        profile.is_admin = not args.remove
        db.commit()
        print(f"{args.email}: {'admin' if profile.is_admin else 'nije admin'}")


if __name__ == "__main__":
    main()
