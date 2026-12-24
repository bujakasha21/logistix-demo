import { describe, expect, it } from "vitest";
import { dayTime, formatDate, formatKm, formatNumber, formatRange, plural } from "./format";
import { makeT } from "./i18n/core";
import { ENGLISH } from "./i18n/en";
import { timeAgo } from "./notifications";
import { parsePrice } from "./offers";
import { floorText } from "./requests";

const t = makeT("sr", null);
const en = makeT("en", ENGLISH);

describe("formatNumber", () => {
  it("groups thousands with a dot and uses a decimal comma", () => {
    expect(formatNumber(3500)).toBe("3.500");
    expect(formatNumber(1234567)).toBe("1.234.567");
    expect(formatNumber(12.5)).toBe("12,5");
    expect(formatNumber(12.46, 1)).toBe("12,5");
    expect(formatNumber(7)).toBe("7");
  });
  it("prints prices in KM", () => expect(formatKm(1250)).toBe("1.250 KM"));
});

describe("plural", () => {
  const jobs = (n: number) => `${n} ${plural(n, "posao", "posla", "poslova")}`;
  it.each([
    [1, "1 posao"],
    [2, "2 posla"],
    [4, "4 posla"],
    [5, "5 poslova"],
    [11, "11 poslova"],
    [12, "12 poslova"],
    [21, "21 posao"],
    [22, "22 posla"],
    [111, "111 poslova"],
  ])("%i", (n, text) => expect(jobs(n)).toBe(text));
});

describe("parsePrice", () => {
  it.each([
    ["450", 450],
    [" 450 KM", 450],
    ["1.250", 1250],
    ["1 250", 1250],
    ["1,250", 1250],
    ["100.000", 100000],
  ])("reads %j", (raw, value) => expect(parsePrice(raw)).toBe(value));
  it.each(["", "0", "-5", "12,5", "1.25", "100.001", "abc", "1.2500"])("refuses %j", (raw) => expect(parsePrice(raw)).toBeNull());
});

describe("dates", () => {
  it("formats ISO days", () => {
    expect(formatDate("2026-12-20")).toBe("20.12.2026.");
    expect(formatDate("2026-12-20T08:30:00Z")).toBe("20.12.2026.");
  });
  it("shortens the first day of a range", () => {
    expect(formatRange("2026-12-17", "2026-12-20")).toBe("17.12. – 20.12.2026.");
    expect(formatRange("2026-12-17", null)).toBe("17.12.2026.");
  });
  it("prints the day and time in Bosnia, in winter and summer", () => {
    expect(dayTime("2026-12-21T15:51:38Z")).toBe("21.12. u 16:51");
    expect(dayTime("2026-07-05T22:05:00Z")).toBe("6.7. u 00:05");
  });
  it("says how long ago", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(timeAgo(t, "2026-12-15T11:59:40Z", now)).toBe("upravo");
    expect(timeAgo(t, "2026-12-15T11:56:00Z", now)).toBe("prije 4 min");
    expect(timeAgo(t, "2026-12-15T09:00:00Z", now)).toBe("prije 3 h");
    expect(timeAgo(t, "2026-12-14T09:00:00Z", now)).toBe("juče");
    // Less than 48 hours ago, but two calendar days back
    expect(timeAgo(t, "2026-12-13T14:00:00Z", now)).toBe("13.12.2026.");
    expect(timeAgo(t, "2026-12-10T09:00:00Z", now)).toBe("10.12.2026.");
  });
});

describe("floorText", () => {
  it("describes the floor and lift", () => {
    expect(floorText(t, null, null)).toBeNull();
    expect(floorText(t, 0, true)).toBe("Prizemlje");
    expect(floorText(t, 3, null)).toBe("3. sprat");
    expect(floorText(t, 3, true)).toBe("3. sprat, ima lift");
    expect(floorText(t, 4, false)).toBe("4. sprat, bez lifta");
  });
});

describe("English", () => {
  it("writes numbers, prices and days the English way", () => {
    expect(en.number(1234.5)).toBe("1,234.5");
    expect(en.km(1250)).toBe("1,250 KM");
    expect(en.date("2026-12-05")).toBe("5 Dec 2026");
    expect(en.range("2026-12-17", "2026-12-20")).toBe("17 Dec – 20 Dec 2026");
    expect(en.dayTime("2026-12-21T15:51:38Z")).toBe("21 Dec at 16:51");
  });
  it("translates, fills in values and picks the word for a number", () => {
    expect(floorText(en, 3, false)).toBe("Floor 3, no lift");
    expect(en.n(1, "tura", "ture", "tura")).toBe("ride");
    expect(en.n(21, "tura", "ture", "tura")).toBe("rides");
    expect(t.n(22, "tura", "ture", "tura")).toBe("ture");
  });
  it("shows our text when there is no English", () => expect(en("Nema prevoda {n}", { n: 1 })).toBe("Nema prevoda 1"));
});
