import type { StoreId, StoreShippingMap } from "@/lib/types";

export type FreeShippingStatus =
  | { kind: "free" }
  | { kind: "gap"; gap: number; threshold: number };

/**
 * What a product of this price still needs to reach the store's free-shipping
 * threshold. `null` when the store publishes no single national threshold,
 * because a two-tier policy (CABA vs interior) would make the gap a lie for
 * every buyer outside the cheapest region.
 */
export function freeShippingStatus(
  price: number,
  threshold: number | undefined,
): FreeShippingStatus | null {
  if (threshold === undefined || threshold <= 0) return null;
  if (price <= 0) return null;
  if (price >= threshold) return { kind: "free" };
  return { kind: "gap", gap: threshold - price, threshold };
}

/**
 * Overlay the thresholds scraped from the stores on top of the static config.
 * A store with no usable extracted row keeps its configured fallback.
 */
export function mergeStoreShipping(
  overrides: StoreShippingMap,
  fallback: StoreShippingMap,
): StoreShippingMap {
  const merged: StoreShippingMap = {};
  for (const id of Object.keys(fallback) as StoreId[]) {
    const base = fallback[id];
    if (!base) continue;
    const override = overrides[id];
    merged[id] =
      override && (override.freeShippingFrom !== null || override.shippingPolicy !== null)
        ? override
        : base;
  }
  return merged;
}
