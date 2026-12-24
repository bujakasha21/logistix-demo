"""How a mail looks. Mail programs know only tables and inline styles, so that is what this is.

The sign-up, password and account mails come from the web app and look the same: frontend/src/lib/mail-template.ts.
Change both together.
"""

from html import escape

from app.i18n import tr

FONT = "font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif"


def render(*, greeting: str, title: str, text: str | None, button: tuple[str, str], route: tuple[str, str] | None = None,
           facts: list[tuple[str, str]] = [], note: str | None = None, lang: str = "sr") -> str:  # noqa: B006
    """`route` is the big "from → to" line and `facts` the label/value pairs under it; everything is escaped here."""
    card = ""
    if route or facts:
        line = ""
        if route:
            line = (
                f'<tr><td colspan="2" style="{FONT};font-size:20px;line-height:28px;font-weight:700;color:#ffffff;padding:20px 24px {4 if facts else 20}px">'
                f'{escape(route[0])} <span style="color:#ff7a1a">&rarr;</span> {escape(route[1])}</td></tr>'
            )
        cells = [
            f'<td width="50%" valign="top" style="{FONT};padding:12px 24px;font-size:13px;line-height:20px;color:#a9b8cf">{escape(label)}<br>'
            f'<span style="font-size:17px;line-height:24px;font-weight:700;color:#ffffff">{escape(value)}</span></td>'
            for label, value in facts
        ]
        if len(cells) % 2:
            cells.append('<td width="50%"></td>')
        rows = "".join(f"<tr>{cells[i]}{cells[i + 1]}</tr>" for i in range(0, len(cells), 2))
        pad = '<tr><td colspan="2" height="8" style="font-size:0;line-height:0">&nbsp;</td></tr>' if rows else ""
        card = (
            '<tr><td style="padding:0 32px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
            f'style="background:#0e2240;border-left:4px solid #ff7a1a">{line}{rows}{pad}</table></td></tr>'
        )
    paragraph = f'<tr><td style="{FONT};padding:0 32px 24px;font-size:16px;line-height:26px;color:#353d46">{escape(text)}</td></tr>' if text else ""
    small = f'<tr><td style="{FONT};padding:0 32px 28px;font-size:13px;line-height:20px;color:#5c6670">{escape(note)}</td></tr>' if note else ""
    label, url = button
    return f"""<!DOCTYPE html>
<html lang="{"en" if lang == "en" else "sr-Latn"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>{escape(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f6f9">
<div style="display:none;max-height:0;overflow:hidden">{escape(text or title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e1e4e8">
<tr><td style="background:#0e2240;padding:22px 32px;border-bottom:4px solid #ff7a1a"><span style="{FONT};font-size:24px;line-height:30px;font-weight:800;color:#ffffff">Logisti<span style="background:#11468f;color:#ffffff;padding:1px 7px;margin-left:2px">X</span></span></td></tr>
<tr><td style="{FONT};padding:32px 32px 6px;font-size:15px;line-height:22px;color:#5c6670">{escape(greeting)}</td></tr>
<tr><td style="{FONT};padding:0 32px 14px;font-size:26px;line-height:34px;font-weight:800;color:#11161b">{escape(title)}</td></tr>
{paragraph}{card}
<tr><td style="padding:0 32px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#11468f"><a href="{escape(url)}" style="{FONT};display:inline-block;padding:15px 30px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">{escape(label)}</a></td></tr></table></td></tr>
{small}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="{FONT};padding:20px 32px;font-size:12px;line-height:19px;color:#5c6670">{tr("LogistiX, prevoz po Bosni i Hercegovini.", lang)}<br>{tr("Dugme ne radi? Otvori:", lang)} <a href="{escape(url)}" style="color:#11468f;word-break:break-all">{escape(url)}</a></td></tr></table>
</td></tr></table>
</body></html>"""
