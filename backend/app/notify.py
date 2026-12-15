"""Notifications: a row for the bell in the dashboard, and the same as a mail.

Mails wait on the session and go out in a background thread only after the commit, so a rolled-back
action (or a test) never sends anything. Without SMTP settings, and always for .test addresses,
the mail is printed to the API's log instead.
"""

import logging
import smtplib
import threading
from email.message import EmailMessage

from sqlalchemy import event
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Notification
from app.users import auth_users

log = logging.getLogger("logistix.mail")


def notify(db: Session, user_id: str, kind: str, title: str, link: str, body: str | None = None) -> None:
    db.add(Notification(user_id=user_id, kind=kind, title=title, body=body, link=link))
    # The address is read now: no SQL can run once the commit is done
    user = auth_users(db, [user_id]).get(user_id)
    if user is not None and user.email:
        db.info.setdefault("mails", []).append((user.email, user.name, title, body, link))


def send(to: str, name: str | None, title: str, body: str | None, link: str) -> None:
    text = f"Zdravo{' ' + name.split()[0] if name else ''},\n\n{title}\n{body + chr(10) if body else ''}\nOtvori: {settings.app_url}{link}\n\nLogistiX"
    if not (settings.smtp_user and settings.smtp_pass) or to.endswith(".test"):
        log.warning("📧 Mail za %s\nNaslov: %s\n%s", to, title, text)
        return
    mail = EmailMessage()
    mail["From"] = settings.mail_from or f"LogistiX <{settings.smtp_user}>"
    mail["To"] = to
    mail["Subject"] = title
    mail.set_content(text)
    try:
        client = smtplib.SMTP_SSL if settings.smtp_port == 465 else smtplib.SMTP
        with client(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_port != 465:
                smtp.starttls()
            smtp.login(settings.smtp_user, settings.smtp_pass)
            smtp.send_message(mail)
    except Exception:  # A failed mail must not break the action that caused it
        log.exception("Mail za %s nije poslan", to)


@event.listens_for(Session, "after_commit")
def _send_after_commit(db: Session) -> None:
    mails = db.info.pop("mails", [])
    if mails:
        threading.Thread(target=lambda: [send(*mail) for mail in mails], daemon=True).start()


@event.listens_for(Session, "after_rollback")
def _drop_after_rollback(db: Session) -> None:
    db.info.pop("mails", None)
