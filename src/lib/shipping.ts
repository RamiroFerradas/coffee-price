export type FreeShippingStatus =
  | { kind: "free" }
  | { kind: "gap"; gap: number };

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
  return { kind: "gap", gap: threshold - price };
}
