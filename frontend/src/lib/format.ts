/**
 * 3500 → "3.500", 12.5 → "12,5". Written by hand because browsers often lack
 * the bs-BA locale and print "3,500", which breaks hydration.
 */
export function formatNumber(n: number, digits = 1) {
  const scale = 10 ** digits;
  const [whole, fraction] = String(Math.round(n * scale) / scale).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return fraction ? `${grouped},${fraction}` : grouped;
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

/** "21.12. u 16:51", always in Bosnian time: the server runs in UTC and must print the same as the browser */
export function dayTime(iso: string) {
  const part = Object.fromEntries(CLOCK.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${Number(part.day)}.${Number(part.month)}. u ${part.hour}:${part.minute}`;
}
