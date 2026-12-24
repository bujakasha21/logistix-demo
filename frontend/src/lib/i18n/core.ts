import * as f from "@/lib/format";

/**
 * Two languages. The code keeps the text in our language and English is looked up by it:
 *   t("Još {n} km", { n: 5 })          a sentence with values
 *   t.n(3, "tura", "ture", "tura")     only the word that goes with a number
 *   t.km(1250), t.date(iso), ...       numbers, prices and days, written as the reader is used to
 * When one text of ours needs two in English, the second gets a mark after "##", which is never shown: t("Odustani##zahtjev").
 * Text kept outside a component (labels in src/lib) is marked with msg() and goes through t() where it is shown.
 * Without an English text ours is shown; i18n.test.ts fails if one is missing.
 */
export type Lang = f.Lang;
export type Dictionary = Record<string, string>;
export type Values = Record<string, string | number>;

export const LANG_COOKIE = "lang";
export const toLang = (value: string | undefined): Lang => (value === "en" ? "en" : "sr");

/** Marks a text for translation without translating it */
export const msg = <const T extends string>(text: T) => text;

export function makeT(lang: Lang, english: Dictionary | null) {
  const find = (key: string) => (lang === "en" && english?.[key]) || null;
  const t = (key: string, values?: Values) => {
    const text = find(key) ?? key.split("##")[0];
    return values ? text.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all)) : text;
  };
  return Object.assign(t, {
    lang,
    /** English is under "tura|ture|tura": "ride|rides" */
    n: (n: number, one: string, few: string, many: string) => {
      const english = find(`${one}|${few}|${many}`);
      if (!english) return f.plural(n, one, few, many);
      const [single, more] = english.split("|");
      return n === 1 ? single : more;
    },
    number: (n: number, digits?: number) => f.formatNumber(n, digits, lang),
    km: (price: number) => f.formatKm(price, lang),
    date: (iso: string) => f.formatDate(iso, lang),
    range: (from: string, to: string | null) => f.formatRange(from, to, lang),
    dayTime: (iso: string) => f.dayTime(iso, lang),
  });
}

export type T = ReturnType<typeof makeT>;
