import { describe, expect, it } from "vitest";
import { centsPerPoundToUsdPerKg, percentChange } from "../market";

describe("centsPerPoundToUsdPerKg", () => {
  it("converts the thread's 624 cents per pound to about 13.76 USD per kg", () => {
    // 6.24 USD/lb was the comment's price; a pound is 0.4536 kg, so a kilo is
    // 2.2046 times more expensive, not cheaper.
    expect(centsPerPoundToUsdPerKg(624)).toBe(13.76);
  });

  it("keeps two decimals", () => {
    expect(centsPerPoundToUsdPerKg(100)).toBe(2.2);
    expect(centsPerPoundToUsdPerKg(1)).toBe(0.02);
  });

  it("rejects nonsense", () => {
    expect(centsPerPoundToUsdPerKg(0)).toBeNull();
    expect(centsPerPoundToUsdPerKg(-10)).toBeNull();
    expect(centsPerPoundToUsdPerKg(Number.NaN)).toBeNull();
  });
});

describe("percentChange", () => {
  it("reports the change against the previous close", () => {
    expect(percentChange(110, 100)).toBe(10);
    expect(percentChange(90, 100)).toBe(-10);
  });

  it("stays null without a usable previous close", () => {
    expect(percentChange(110, null)).toBeNull();
    expect(percentChange(110, undefined)).toBeNull();
    expect(percentChange(110, 0)).toBeNull();
  });
});
