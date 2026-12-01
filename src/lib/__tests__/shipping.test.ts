import { describe, expect, it } from "vitest";
import { freeShippingStatus } from "../shipping";

describe("freeShippingStatus", () => {
  it("returns null when the store publishes no threshold", () => {
    expect(freeShippingStatus(20000, undefined)).toBeNull();
    expect(freeShippingStatus(20000, 0)).toBeNull();
  });

  it("reports the gap when the product is below the threshold", () => {
    expect(freeShippingStatus(21900, 150000)).toEqual({ kind: "gap", gap: 128100 });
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
