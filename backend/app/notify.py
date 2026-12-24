"""Notifications: a row for the bell in the dashboard, the same on the user's devices (app/push.py), and as a mail.

Mails wait on the session and go out only after the commit (before the API answers), so a
rolled-back action (or a test) never sends anything. Without SMTP settings, and always for .test addresses,
the mail is printed to the API's log instead.
"""

import logging
import smtplib
from dataclasses import dataclass, field
from email.message import EmailMessage

from sqlalchemy import event
from sqlalchemy.orm import Session

from app import push
from app.config import settings
from app.i18n import T, tr
from app.mail_template import render
from app.models import Notification, Profile
from app.users import DELETED_ID, auth_users

log = logging.getLogger("logistix.mail")


# What the button in the mail says, by kind of notification
BUTTONS = {
    "new_ride": "Pogledaj turu",
    "private_request": "Pošalji ponudu",
    "offer_new": "Pogledaj ponudu",
    "outbid": "Spusti cijenu",
    "proposal": "Odgovori na prijedlog",
    "agreed": "Otvori razgovor",
    "tracking": "Prati turu",
    "problem": "Pogledaj prevoz",
    "tomorrow": "Otvori razgovor",
    "rate_job": "Ocijeni prevoz",
    "review": "Otvori ocjene",
    "report": "Otvori prijavu",
    "report_message": "Otvori razgovor",
    "report_closed": "Otvori prijavu",
}


@dataclass
class Mail:
    """What a mail has besides the notification's title, text and link."""

    # From and to, as one big line
    route: tuple[str, str] | None = None
    facts: list[tuple[str, T | str]] = field(default_factory=list)
    # Instead of the notification's text, when the facts already say it
    text: T | str | None = None
    note: str | None = None

    def to(self, lang: str) -> "Mail":
        return Mail(self.route, [(tr(label, lang), tr(value, lang)) for label, value in self.facts], self.text and tr(self.text, lang), self.note and tr(self.note, lang))


@dataclass
class Waiting:
    to: str
    name: str | None
    kind: str
    title: str
    link: str
    body: str | None
    mail: Mail
    lang: str = "sr"

    def message(self) -> EmailMessage:
        greeting = tr(T("Zdravo {name},", name=self.name.split()[0]) if self.name else "Zdravo,", self.lang)
        url, button = f"{settings.app_url}{self.link}", tr(BUTTONS.get(self.kind, "Otvori LogistiX"), self.lang)
        text, m = self.mail.text or self.body, self.mail
        facts = "\n".join(f"{label}: {value}" for label, value in ([(tr("Relacija", self.lang), " → ".join(m.route))] if m.route else []) + m.facts)
        message = EmailMessage()
        message["From"] = settings.mail_from or f"LogistiX <{settings.smtp_user}>"
        message["To"] = self.to
        message["Subject"] = self.title
        message.set_content("\n\n".join(part for part in (greeting, self.title, text, facts, f"{button}: {url}", m.note, "LogistiX") if part))
        message.add_alternative(
            render(greeting=greeting, title=self.title, text=text, button=(button, url), route=m.route, facts=m.facts, note=m.note, lang=self.lang), subtype="html"
        )
        return message


def notify(db: Session, user_id: str, kind: str, title: T | str, link: str, body: T | str | None = None, mail: Mail | None = Mail()) -> None:
    """In the language of the one it is for. `mail=None`: no mail."""
    if user_id == DELETED_ID:
        return
    profile = db.get(Profile, user_id)
    lang = profile.language if profile else "sr"
    title, body = tr(title, lang), body and tr(body, lang)
    db.add(Notification(user_id=user_id, kind=kind, title=title, body=body, link=link))
    push.queue(db, user_id, title, link, body, tag=f"{kind}:{link}")
    if mail is None:
        return
    # The address is read now: no SQL can run once the commit is done
    user = auth_users(db, [user_id]).get(user_id)
    if user is not None and user.email:
        db.info.setdefault("mails", []).append(Waiting(user.email, user.name, kind, title, link, body, mail.to(lang), lang))


def send(mails: list[Waiting]) -> None:
    """All mails of one action over one connection: signing in to the mail server is the slow part."""
    real = []
    for mail in mails:
        if not (settings.smtp_user and settings.smtp_pass) or mail.to.endswith(".test"):
            log.warning("📧 Mail za %s\nNaslov: %s\n%s", mail.to, mail.title, mail.message().get_body(("plain",)).get_content())
        else:
            real.append(mail)
    if not real:
        return
    try:
        client = smtplib.SMTP_SSL if settings.smtp_port == 465 else smtplib.SMTP
        with client(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_port != 465:
                smtp.starttls()
            smtp.login(settings.smtp_user, settings.smtp_pass)
            for mail in real:
                try:
                    smtp.send_message(mail.message())
                except (smtplib.SMTPResponseException, smtplib.SMTPRecipientsRefused):  # One bad address must not stop the rest
                    log.exception("Mail za %s nije poslan", mail.to)
    except Exception:  # A failed mail must not break the action that caused it
        log.exception("Mailovi nisu poslani: %s", len(real))


@event.listens_for(Session, "after_commit")
def _send_after_commit(db: Session) -> None:
    # Sent before the API answers, not in a background thread: on Vercel the function is
    # stopped as soon as it has answered, and a thread would be cut off with the mail unsent.
    if mails := db.info.pop("mails", []):
        send(mails)
    if pushes := db.info.pop("pushes", []):
        push.send(pushes)


@event.listens_for(Session, "after_rollback")
def _drop_after_rollback(db: Session) -> None:
    db.info.pop("mails", None)
    db.info.pop("pushes", None)
