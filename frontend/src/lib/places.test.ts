import { describe, expect, it } from "vitest";
import { distanceKm } from "./geo";
import { findPlace, plain, suggestPlaces } from "./places";
import { safeNext } from "./redirect";

describe("places", () => {
  it("ignores č, ć, š, ž, đ and case", () => {
    expect(plain("Šiškovići")).toBe("siskovici");
    expect(plain("Đurđevik")).toBe("djurdjevik");
  });
  it("finds a place typed without diacritics", () => {
    expect(findPlace("banja luka")?.name).toBe("Banja Luka");
    expect(findPlace("  ")).toBeUndefined();
    expect(findPlace("Atlantida")).toBeUndefined();
  });
  it("suggests names that start with the text first", () => {
    const list = suggestPlaces("bi");
    expect(list[0]).toBe("Bihać");
    expect(list).toContain("Bijeljina");
    expect(list.length).toBeLessThanOrEqual(6);
    expect(suggestPlaces("")).toEqual([]);
  });
});

describe("distanceKm", () => {
  it("measures straight-line distance", () => {
    const sarajevo: [number, number] = [43.8563, 18.4131];
    const tuzla: [number, number] = [44.5384, 18.6671];
    expect(distanceKm(sarajevo, sarajevo)).toBe(0);
    expect(distanceKm(sarajevo, tuzla)).toBeGreaterThan(75);
    expect(distanceKm(sarajevo, tuzla)).toBeLessThan(85);
  });
});

describe("safeNext", () => {
  it("keeps internal paths", () => expect(safeNext("/dashboard/ture?x=1")).toBe("/dashboard/ture?x=1"));
  it.each(["https://evil.example", "//evil.example", "dashboard", null, undefined, 5])("refuses %j", (value) =>
    expect(safeNext(value)).toBe("/dashboard"),
  );
});
