import { describe, expect, it } from "vitest";
import { dayTime, formatNumber, plural } from "./format";
import { formatKm, parsePrice } from "./offers";
import { floorText, formatDate, formatRange } from "./requests";
import { timeAgo } from "./notifications";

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
    expect(timeAgo("2026-12-15T11:59:40Z", now)).toBe("upravo");
    expect(timeAgo("2026-12-15T11:56:00Z", now)).toBe("prije 4 min");
    expect(timeAgo("2026-12-15T09:00:00Z", now)).toBe("prije 3 h");
    expect(timeAgo("2026-12-14T09:00:00Z", now)).toBe("juče");
    // Less than 48 hours ago, but two calendar days back
    expect(timeAgo("2026-12-13T14:00:00Z", now)).toBe("13.12.2026.");
    expect(timeAgo("2026-12-10T09:00:00Z", now)).toBe("10.12.2026.");
  });
});

describe("floorText", () => {
  it("describes the floor and lift", () => {
    expect(floorText(null, null)).toBeNull();
    expect(floorText(0, true)).toBe("Prizemlje");
    expect(floorText(3, null)).toBe("3. sprat");
    expect(floorText(3, true)).toBe("3. sprat, ima lift");
    expect(floorText(4, false)).toBe("4. sprat, bez lifta");
  });
});
