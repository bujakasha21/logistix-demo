import { describe, expect, it } from "vitest";
import { fitInside } from "./upload-image";

describe("fitInside", () => {
  it("shrinks by the longest side and keeps the shape", () => {
    expect(fitInside(4032, 3024, 2400)).toEqual({ width: 2400, height: 1800 });
    expect(fitInside(3024, 4032, 2400)).toEqual({ width: 1800, height: 2400 });
  });
  it("never enlarges, and never goes to zero", () => {
    expect(fitInside(800, 600, 2400)).toEqual({ width: 800, height: 600 });
    expect(fitInside(10000, 1, 2400)).toEqual({ width: 2400, height: 1 });
  });
});
