import { describe, expect, it } from "vitest";
import {
  centsPerPoundToUsdPerKg,
  parseMepRate,
  percentChange,
  usdPerKgToArs,
} from "../market";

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

describe("usdPerKgToArs", () => {
  it("converts the USD/kg quote at the MEP rate", () => {
    expect(usdPerKgToArs(6.03, 1653.6)).toBe(9971);
  });

  it("rejects invalid prices or rates", () => {
    expect(usdPerKgToArs(0, 1653.6)).toBeNull();
    expect(usdPerKgToArs(6.03, 0)).toBeNull();
    expect(usdPerKgToArs(6.03, Number.NaN)).toBeNull();
  });
});

describe("parseMepRate", () => {
  it("prefers the sell rate and keeps the update timestamp", () => {
    expect(
      parseMepRate({
        compra: 1648.5,
        venta: 1653.6,
        fechaActualizacion: "2026-12-16T21:05:00.000Z",
      }),
    ).toEqual({ rate: 1653.6, asOf: "2026-12-16T21:05:00.000Z" });
  });

  it("falls back to the buy rate when sell is missing", () => {
    expect(parseMepRate({ compra: 1648.5 })).toEqual({ rate: 1648.5, asOf: null });
  });

  it("rejects unusable payloads", () => {
    expect(parseMepRate(null)).toBeNull();
    expect(parseMepRate({})).toBeNull();
    expect(parseMepRate({ venta: 0 })).toBeNull();
    expect(parseMepRate({ venta: "1653" })).toBeNull();
  });
});
