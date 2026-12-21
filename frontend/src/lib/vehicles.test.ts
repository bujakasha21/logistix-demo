import { describe, expect, it } from "vitest";
import { payloadClass } from "./vehicles";

describe("payloadClass", () => {
  it("shows the class a vehicle was saved in", () => {
    expect([3500, 7500, 12000, 40000].map(payloadClass)).toEqual(["Do 3,5 t", "3,5 – 7,5 t", "7,5 – 12 t", "Preko 12 t"]);
  });

  it("puts older exact numbers into their class", () => {
    expect([800, 3501, 24000, 60000].map(payloadClass)).toEqual(["Do 3,5 t", "3,5 – 7,5 t", "Preko 12 t", "Preko 12 t"]);
  });
});
