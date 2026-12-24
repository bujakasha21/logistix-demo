export type Lang = "sr" | "en";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * 3500 → "3.500", 12.5 → "12,5"; English "3,500" and "12.5". Written by hand because browsers often lack
 * the bs-BA locale and print "3,500", which breaks hydration.
 */
export function formatNumber(n: number, digits = 1, lang: Lang = "sr") {
  const scale = 10 ** digits;
  const [whole, fraction] = String(Math.round(n * scale) / scale).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, lang === "en" ? "," : ".");
  return fraction ? `${grouped}${lang === "en" ? "." : ","}${fraction}` : grouped;
}

/** Serbian plural: 1 posao, 2 posla, 5 poslova (11–14 take the "many" form) */
export function plural(n: number, one: string, few: string, many: string) {
  const ten = n % 10;
  const hundred = n % 100;
  if (ten === 1 && hundred !== 11) return one;
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return few;
  return many;
}

const CLOCK = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Sarajevo", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "21.12. u 16:51", English "21 Dec at 16:51"; always in Bosnian time: the server runs in UTC and must print the same as the browser */
export function dayTime(iso: string, lang: Lang = "sr") {
  const part = Object.fromEntries(CLOCK.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  if (lang === "en") return `${Number(part.day)} ${MONTHS[Number(part.month) - 1]} at ${part.hour}:${part.minute}`;
  return `${Number(part.day)}.${Number(part.month)}. u ${part.hour}:${part.minute}`;
}

/** 1250 → "1.250 KM", English "1,250 KM" */
export const formatKm = (price: number, lang: Lang = "sr") => `${formatNumber(price, 1, lang)} KM`;

/** 2026-12-20 → "20.12.2026.", English "20 Dec 2026" */
export function formatDate(iso: string, lang: Lang = "sr") {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return lang === "en" ? `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}` : `${d}.${m}.${y}.`;
}

/** "20.12.2026." or "20.12. – 23.12.2026."; English "20 Dec – 23 Dec 2026" */
export function formatRange(from: string, to: string | null, lang: Lang = "sr") {
  if (!to) return formatDate(from, lang);
  const first = formatDate(from, lang);
  return `${lang === "en" ? first.slice(0, -5) : first.slice(0, 6)} – ${formatDate(to, lang)}`;
}
