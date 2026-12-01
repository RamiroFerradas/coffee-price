import { describe, expect, it } from "vitest";
import type { Product } from "@/lib/types";
import {
  isValidEmail,
  matchingAlerts,
  normalizeEmail,
  parseTargetPricePerKg,
  type PriceAlert,
} from "../alerts";

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: "p1",
    store: "indigoroasters",
    external_id: "1",
    name: "Café de Colombia Huila",
    url: "https://example.com/p",
    image_url: null,
    roaster: "Indigo Coffee Roasters",
    origin: "Colombia",
    variety: null,
    category: "single-origin",
    grind: null,
    grams: 250,
    price: 8000,
    price_per_kg: 32000,
    in_stock: true,
    free_shipping: null,
    shipping_note: null,
    installments: null,
    tasting_notes: null,
    process: null,
    roast_level: null,
    altitude: null,
    score: null,
    fetched_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function alert(overrides: Partial<PriceAlert> = {}): PriceAlert {
  return {
    email: "vos@ejemplo.com",
    store: null,
    target_price_per_kg: 40000,
    ...overrides,
  };
}

describe("normalizeEmail / isValidEmail", () => {
  it("trims and lowercases before storing", () => {
    expect(normalizeEmail("  Vos@Ejemplo.COM ")).toBe("vos@ejemplo.com");
  });

  it("rejects obvious typos", () => {
    expect(isValidEmail("vos@ejemplo.com")).toBe(true);
    expect(isValidEmail("vos@ejemplo")).toBe(false);
    expect(isValidEmail("vos ejemplo.com")).toBe(false);
    expect(isValidEmail("@ejemplo.com")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("parseTargetPricePerKg", () => {
  it("reads what a visitor types in pesos", () => {
    expect(parseTargetPricePerKg("45000")).toBe(45000);
    expect(parseTargetPricePerKg("45.000")).toBe(45000);
    expect(parseTargetPricePerKg("$45.000")).toBe(45000);
    expect(parseTargetPricePerKg(45000)).toBe(45000);
  });

  it("rejects zero, negatives and garbage", () => {
    expect(parseTargetPricePerKg("0")).toBeNull();
    expect(parseTargetPricePerKg("-100")).toBeNull();
    expect(parseTargetPricePerKg("")).toBeNull();
    expect(parseTargetPricePerKg("abc")).toBeNull();
  });
});

describe("matchingAlerts", () => {
  it("matches when the product is at or below the target", () => {
    const matches = matchingAlerts([alert({ target_price_per_kg: 32000 })], [product()]);
    expect(matches).toHaveLength(1);
    expect(matches[0].product.id).toBe("p1");
  });

  it("does not match above the target", () => {
    expect(matchingAlerts([alert({ target_price_per_kg: 31000 })], [product()])).toEqual([]);
  });

  it("ignores out-of-stock products and products without a per-kg price", () => {
    expect(
      matchingAlerts(
        [alert()],
        [product({ in_stock: false }), product({ id: "p2", price_per_kg: null })],
      ),
    ).toEqual([]);
  });

  it("honours the roaster scope", () => {
    const other = product({ id: "p2", store: "flatnwhite" });
    expect(matchingAlerts([alert({ store: "flatnwhite" })], [product(), other])).toEqual([
      { alert: alert({ store: "flatnwhite" }), product: other },
    ]);
  });

  it("points at the cheapest matching product", () => {
    const cheap = product({ id: "cheap", price_per_kg: 20000 });
    const mid = product({ id: "mid", price_per_kg: 30000 });
    const matches = matchingAlerts([alert()], [mid, cheap]);
    expect(matches[0].product.id).toBe("cheap");
  });

  it("emits one match per alert, not one per product", () => {
    const matches = matchingAlerts([alert(), alert({ email: "otro@ejemplo.com" })], [
      product(),
      product({ id: "p2", price_per_kg: 25000 }),
    ]);
    expect(matches).toHaveLength(2);
    expect(matches.every((match) => match.product.id === "p2")).toBe(true);
  });
});
