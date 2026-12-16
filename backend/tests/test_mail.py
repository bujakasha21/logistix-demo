"""Mails of one action go over one connection, never to .test addresses, and one bad address does not stop the rest."""

import smtplib

from app import notify

real_send = notify.send  # taken before conftest replaces it


def test_one_connection_for_all_mails(monkeypatch):
    sent, connections = [], []

    class FakeSMTP:
        def __init__(self, *args, **kwargs):
            connections.append(self)

        __enter__ = lambda self: self  # noqa: E731
        __exit__ = lambda self, *args: None  # noqa: E731
        starttls = lambda self: None  # noqa: E731
        login = lambda self, *args: None  # noqa: E731

        def send_message(self, mail):
            if mail["To"] == "losa@adresa.ba":
                raise smtplib.SMTPRecipientsRefused({})
            sent.append(mail)

    monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(smtplib, "SMTP_SSL", FakeSMTP)
    monkeypatch.setattr(notify.settings, "smtp_user", "x@y.ba")
    monkeypatch.setattr(notify.settings, "smtp_pass", "x")
    to = ["losa@adresa.ba", "a@primjer.ba", "demo@logistix.test", "b@primjer.ba"]
    mail = notify.Mail(route=("Tuzla", "<b>Zenica</b>"), facts=[("Kada", "20.12.2026.")], note="Isključi u profilu.")
    real_send([notify.Waiting(address, "Ana Anić", "new_ride", "Nova tura: Tuzla → Zenica", "/dashboard/ture/1", "Sutra.", mail) for address in to])

    assert len(connections) == 1 and [m["To"] for m in sent] == ["a@primjer.ba", "b@primjer.ba"]
    text = sent[0].get_body(("plain",)).get_content()
    assert text.startswith("Zdravo Ana,") and "Kada: 20.12.2026." in text and "/dashboard/ture/1" in text and "Isključi u profilu." in text
    html = sent[0].get_body(("html",)).get_content()
    # What users typed is text, never markup
    assert "Pogledaj turu" in html and "&lt;b&gt;Zenica" in html and "<b>Zenica" not in html
