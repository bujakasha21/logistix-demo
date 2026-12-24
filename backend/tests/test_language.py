"""Errors come in the reader's language, notifications and mails in the language of the one they are for."""

import ast
import re
from datetime import date
from pathlib import Path

from app import notify
from app.english import ENGLISH
from app.i18n import T, tr
from tests.test_messages import offer_between

APP = Path(notify.__file__).parent
# Calls whose texts people read, and those only an admin reads (in our language) or a script does
WRITES = {"HTTPException", "T", "notify", "notify_once", "system_message", "Mail", "tr", "for_reader"}
ADMIN_ONLY = {"routers/admin.py", "routers/admin_reports.py", "routers/cron.py", "fuel.py"}


def texts(file: Path) -> set[str]:
    found = set()
    for node in ast.walk(ast.parse(file.read_text())):
        if isinstance(node, ast.JoinedStr):
            literal = "".join(v.value for v in node.values if isinstance(v, ast.Constant))
            assert not re.search("[čćžšđ]", literal), f"{file.name}:{node.lineno} use T(...) instead of an f-string"
        if isinstance(node, ast.Call) and getattr(node.func, "id", None) in WRITES:
            found |= {c.value for arg in [*node.args, *[k.value for k in node.keywords]] for c in ast.walk(arg) if isinstance(c, ast.Constant) and isinstance(c.value, str)}
        if isinstance(node, ast.Assign):
            found |= {c.value for c in ast.walk(node.value) if isinstance(c, ast.Constant) and isinstance(c.value, str) and re.match("[A-ZČĆŽŠĐ][a-zčćžšđ]+ ", c.value)}
    return {t for t in found if re.search("[A-ZČĆŽŠĐ][a-zčćžšđ]|[čćžšđ]", t) and not re.search("INSERT|SELECT|UPDATE|DELETE", t)}


def test_everything_people_read_has_english():
    missing = {(str(f.relative_to(APP)), t) for f in APP.rglob("*.py") if f.name != "english.py" and str(f.relative_to(APP)) not in ADMIN_ONLY for t in texts(f) if t not in ENGLISH}
    assert missing == set()


def test_values_match():
    values = lambda s: sorted(re.findall(r"\{\w+\}", s))  # noqa: E731
    assert [k for k, v in ENGLISH.items() if values(k) != values(v)] == []


def test_dates_and_nested_texts():
    text = T("Dogovoreno: {price} KM, {day}", price=450, day=date(2026, 12, 5))
    assert tr(text, "sr") == "Dogovoreno: 450 KM, 05.12.2026."
    assert tr(text, "en") == "Agreed: 450 KM, 5 Dec 2026"
    assert tr(T("{title}: prevoz stoji", title="Probušena guma"), "en") == "Flat tyre: the transport has stopped"
    # Braces somebody typed are only text
    assert tr(T("{name} za {route}.", name="{x}", route="A → B"), "en") == "{x} for A → B."


def test_errors_follow_the_request(client, headers):
    assert client.get("/me/profile", headers=headers).json()["detail"] == "Profil još nije napravljen."
    assert client.get("/me/profile", headers={**headers, "Accept-Language": "en"}).json()["detail"] == "There is no profile yet."
    # What a browser sends by itself is not a choice
    assert client.get("/me/profile", headers={**headers, "Accept-Language": "en-US,en;q=0.9"}).json()["detail"] == "Profil još nije napravljen."
    assert client.get("/me/profile", headers={"Accept-Language": "en"}).json()["detail"] == "You aren't signed in."


def test_each_side_reads_their_own_language(client, db, monkeypatch):
    mails = []
    monkeypatch.setattr(notify, "send", mails.extend)
    customer, driver, request_id, offer_id = offer_between(client, db)
    # The customer opens the app in English, the carrier never chose a language
    english = {**customer, "Accept-Language": "en"}
    client.get("/me/profile", headers=english)
    client.post(f"/offers/{offer_id}/proposals", json={"price_km": 230, "transport_date": client.get(f"/requests/{request_id}", headers=customer).json()["transport_date"]}, headers=driver)
    [proposal, *_] = client.get("/me/notifications", headers=english).json()["items"]
    assert proposal["title"].startswith("New proposal: 230 KM, ")
    text = mails[-1].message().get_body(("plain",)).get_content()
    assert text.startswith("Hi ") and "Price: 230 KM" in text and "Reply to the proposal: " in text and "Zdravo" not in text
    assert '<html lang="en">' in mails[-1].message().get_body(("html",)).get_content()

    # Confirmed in English, but the carrier hears about it in ours
    message = client.get(f"/offers/{offer_id}/messages", headers=english).json()["messages"][-1]
    client.post(f"/messages/{message['id']}/accept", headers=english)
    assert client.get("/me/notifications", headers=driver).json()["items"][0]["title"].startswith("Dogovoreno: 230 KM")
    line = lambda who: client.get(f"/offers/{offer_id}/messages", headers=who).json()["messages"][-1]["body"]  # noqa: E731
    assert line(english).startswith("Agreed: 230 KM") and line(driver).startswith("Dogovoreno: 230 KM")

    # A request without the header (the daily reminders) changes nothing; choosing ours again does
    client.get("/me/profile", headers=customer)
    client.post(f"/offers/{offer_id}/stage", json={"stage": "loaded"}, headers=driver)
    assert client.get("/me/notifications", headers=customer).json()["items"][0]["title"] == "The goods are loaded"
    client.get("/me/profile", headers={**customer, "Accept-Language": "sr"})
    client.post(f"/offers/{offer_id}/stage", json={"stage": "on_the_way"}, headers=driver)
    assert client.get("/me/notifications", headers=customer).json()["items"][0]["title"] == "Roba je na putu"
