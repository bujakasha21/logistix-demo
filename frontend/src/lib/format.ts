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
