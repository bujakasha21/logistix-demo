"""English for what the API writes: errors, notifications, mails and lines in conversations.

Our text stays in the code and is the key; ENGLISH in app/english.py has the other side. A fixed text
is an ordinary string, one with values in it is T("Nova ponuda: {price}", price=...). Nothing is
translated until it is known who reads it: an error by the request's language, a notification by the
language the person last used (Profile.language). The web app does the same in frontend/src/lib/i18n.
"""

from contextvars import ContextVar
from datetime import date

from app.english import ENGLISH

# The web app sends exactly "sr" or "en"; what a browser sends by itself ("en-US,en;q=0.9") does not count
LANGUAGES = ("sr", "en")
_asked: ContextVar[str | None] = ContextVar("language", default=None)

MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


class T:
    """A text with {values}; a date or another text among them is written in the same language."""

    def __init__(self, text: str, /, **values: object):
        self.text, self.values = text, values


def tr(text: "T | str", lang: str) -> str:
    if isinstance(text, T):
        return tr(text.text, lang).format(**{name: _value(value, lang) for name, value in text.values.items()})
    return ENGLISH.get(text, text) if lang == "en" else text


def _value(value: object, lang: str) -> str:
    if isinstance(value, date):
        return f"{value.day} {MONTHS[value.month - 1]} {value.year}" if lang == "en" else value.strftime("%d.%m.%Y.")
    return tr(value, lang) if isinstance(value, (T, str)) else str(value)


def asked() -> str | None:
    """The language the request names, or None (then nobody has chosen one)."""
    return _asked.get()


def for_reader(text: "T | str") -> str:
    """In the language of whoever sent this request."""
    return tr(text, asked() or "sr")


class LanguageMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            header = dict(scope["headers"]).get(b"accept-language", b"").decode("latin-1")
            _asked.set(header if header in LANGUAGES else None)
        await self.app(scope, receive, send)
