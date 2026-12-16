import { describe, expect, it } from "vitest";
import { freeShippingStatus, mergeStoreShipping } from "../shipping";
import type { StoreShippingMap } from "@/lib/types";

describe("freeShippingStatus", () => {
  it("returns null when the store publishes no threshold", () => {
    expect(freeShippingStatus(20000, undefined)).toBeNull();
    expect(freeShippingStatus(20000, 0)).toBeNull();
  });

  it("reports the gap and threshold when the product is below the threshold", () => {
    expect(freeShippingStatus(21900, 150000)).toEqual({
      kind: "gap",
      gap: 128100,
      threshold: 150000,
    });
  });

  it("treats the exact threshold as free shipping", () => {
    expect(freeShippingStatus(150000, 150000)).toEqual({ kind: "free" });
  });

  it("treats anything above the threshold as free shipping", () => {
    expect(freeShippingStatus(99900, 77000)).toEqual({ kind: "free" });
  });

  it("ignores a zero or negative price", () => {
    expect(freeShippingStatus(0, 150000)).toBeNull();
    expect(freeShippingStatus(-5, 150000)).toBeNull();
  });
});

describe("mergeStoreShipping", () => {
  it("prefers extracted rows and keeps the static fallback for missing stores", () => {
    const fallback: StoreShippingMap = {
      manifiesto: {
        freeShippingFrom: 110000,
        shippingPolicy: "Envío gratis desde $110.000",
      },
      johnandjoe: {
        freeShippingFrom: null,
        shippingPolicy: "Envío gratis en CABA desde $105.000 · GBA desde $135.000",
      },
    };
    const overrides: StoreShippingMap = {
      manifiesto: {
        freeShippingFrom: 120000,
        shippingPolicy: "Envío gratis desde $120.000",
      },
    };
    expect(mergeStoreShipping(overrides, fallback)).toEqual({
      manifiesto: {
        freeShippingFrom: 120000,
        shippingPolicy: "Envío gratis desde $120.000",
      },
      johnandjoe: fallback.johnandjoe,
    });
  });

  it("treats an all-null override as no data and keeps the fallback", () => {
    const fallback: StoreShippingMap = {
      manifiesto: {
        freeShippingFrom: 110000,
        shippingPolicy: "Envío gratis desde $110.000",
      },
    };
    const overrides: StoreShippingMap = {
      manifiesto: { freeShippingFrom: null, shippingPolicy: null },
    };
    expect(mergeStoreShipping(overrides, fallback)).toEqual(fallback);
  });
});
