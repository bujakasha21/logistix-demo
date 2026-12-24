// How a mail looks. Mail programs know only tables and inline styles, so that is what this is.
// Notifications (offers, agreements, rides) come from the API and look the same:
// backend/app/mail_template.py. Change both together.

import type { T } from "./i18n/core";

const FONT = "font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);

export type MailContent = {
  t: T;
  greeting: string;
  title: string;
  text: string;
  button: { label: string; url: string };
  /** Small print under the button */
  note?: string;
};

export function mailHtml({ t, greeting, title, text, button, note }: MailContent) {
  const url = escape(button.url);
  const small = note ? `<tr><td style="${FONT};padding:0 32px 28px;font-size:13px;line-height:20px;color:#5c6670">${escape(note)}</td></tr>` : "";
  return `<!DOCTYPE html>
<html lang="${t.lang === "en" ? "en" : "sr-Latn"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escape(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f6f9">
<div style="display:none;max-height:0;overflow:hidden">${escape(text)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e1e4e8">
<tr><td style="background:#0e2240;padding:22px 32px;border-bottom:4px solid #ff7a1a"><span style="${FONT};font-size:24px;line-height:30px;font-weight:800;color:#ffffff">Logisti<span style="background:#11468f;color:#ffffff;padding:1px 7px;margin-left:2px">X</span></span></td></tr>
<tr><td style="${FONT};padding:32px 32px 6px;font-size:15px;line-height:22px;color:#5c6670">${escape(greeting)}</td></tr>
<tr><td style="${FONT};padding:0 32px 14px;font-size:26px;line-height:34px;font-weight:800;color:#11161b">${escape(title)}</td></tr>
<tr><td style="${FONT};padding:0 32px 24px;font-size:16px;line-height:26px;color:#353d46">${escape(text)}</td></tr>
<tr><td style="padding:0 32px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#11468f"><a href="${url}" style="${FONT};display:inline-block;padding:15px 30px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">${escape(button.label)}</a></td></tr></table></td></tr>
${small}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="${FONT};padding:20px 32px;font-size:12px;line-height:19px;color:#5c6670">${t("LogistiX, prevoz po Bosni i Hercegovini.")}<br>${t("Dugme ne radi? Otvori:")} <a href="${url}" style="color:#11468f;word-break:break-all">${url}</a></td></tr></table>
</td></tr></table>
</body></html>`;
}

/** The same for mail programs that show plain text, and for the dev log */
export const mailText = ({ greeting, title, text, button, note }: MailContent) =>
  [greeting, title, text, `${button.label}: ${button.url}`, note, "LogistiX"].filter(Boolean).join("\n\n");
