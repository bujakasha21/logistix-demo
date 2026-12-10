// Development: emails are printed to the terminal where `npm run dev` runs.
// Production: replace with Resend or SMTP before go-live.
type Mail = { to: string; subject: string; text: string };

export async function sendMail({ to, subject, text }: Mail) {
  console.log(`\n📧 Mail za ${to}\nNaslov: ${subject}\n${text}\n`);
}
