import "server-only";
import nodemailer from "nodemailer";
import { mailHtml, mailText, type MailContent } from "./mail-template";

// With SMTP_USER and SMTP_PASS set, mails go out over SMTP (Gmail by default).
// Without them (fresh clone, tests), mails are printed to the terminal where `npm run dev` runs.
type Mail = MailContent & { to: string; subject: string };

const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const port = Number(process.env.SMTP_PORT ?? 465);

const transport =
  user && pass
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST ?? "smtp.gmail.com",
        port,
        secure: port === 465,
        auth: { user, pass },
      })
    : null;

export async function sendMail({ to, subject, ...content }: Mail) {
  const text = mailText(content);
  // .test addresses (demo and test accounts) never exist, so nothing is sent to them
  if (!transport || to.endsWith(".test")) {
    console.log(`\n📧 Mail za ${to}\nNaslov: ${subject}\n${text}\n`);
    return;
  }
  await transport.sendMail({
    from: process.env.MAIL_FROM ?? `LogistiX <${user}>`,
    to,
    subject,
    text,
    html: mailHtml(content),
  });
}
