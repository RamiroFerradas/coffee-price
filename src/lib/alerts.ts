import { parseArsPrice } from "@/lib/normalize";
import type { Product, StoreId } from "@/lib/types";

export interface PriceAlert {
  id?: string;
  email: string;
  store: StoreId | null;
  target_price_per_kg: number;
}

export interface AlertMatch<A extends PriceAlert = PriceAlert> {
  alert: A;
  product: Product;
}

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Deliberately permissive: the confirmation email is the real proof that the
 * address exists, so the shape check only rejects obvious typos and abuse.
 */
export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_SHAPE.test(email);
}

/** Accepts what a visitor types ("12.000", "$12.000", "12000") as ARS per kg. */
export function parseTargetPricePerKg(raw: string | number): number | null {
  // `parseArsPrice` strips anything that is not a digit or separator, so a
  // leading minus would silently turn "-100" into 100.
  if (typeof raw === "string" && raw.trim().startsWith("-")) return null;
  const value = typeof raw === "number" ? raw : parseArsPrice(raw);
  if (value === null || !Number.isFinite(value) || value <= 0) return null;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : null;
}

function cheapestMatchingProduct(
  products: readonly Product[],
  alert: Pick<PriceAlert, "store" | "target_price_per_kg">,
): Product | null {
  let best: Product | null = null;
  for (const product of products) {
    if (!product.in_stock) continue;
    if (product.price_per_kg === null) continue;
    if (product.price_per_kg > alert.target_price_per_kg) continue;
    if (alert.store !== null && product.store !== alert.store) continue;
    if (best === null || product.price_per_kg < (best.price_per_kg ?? Infinity)) best = product;
  }
  return best;
}

/**
 * One row per alert that has something to announce, pointing at the cheapest
 * product that crossed its threshold.
 */
export function matchingAlerts<A extends PriceAlert>(
  alerts: readonly A[],
  products: readonly Product[],
): AlertMatch<A>[] {
  const matches: AlertMatch<A>[] = [];
  for (const alert of alerts) {
    const product = cheapestMatchingProduct(products, alert);
    if (product !== null) matches.push({ alert, product });
  }
  return matches;
}
