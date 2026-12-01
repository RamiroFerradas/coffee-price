import { parseArsPrice } from "@/lib/normalize";
import type { RawProduct } from "@/lib/types";
import {
  absoluteUrl,
  dedupeByExternalId,
  extractLdJsonBlocks,
  firstImageUrl,
  gramsFromWeight,
  inStockFromAvailability,
} from "./ldjson";
import { delay, fetchText, type FetchFn } from "./http";
import type { ProductGroupStore } from "./stores";

interface LdVariantOffer {
  price?: string | number;
  priceCurrency?: string;
  availability?: string;
  url?: string;
}

interface LdVariant {
  name?: string;
  sku?: string;
  size?: string;
  weight?: unknown;
  url?: string;
  offers?: LdVariantOffer | LdVariantOffer[];
}

/** A `ProductGroup` groups one coffee's bag sizes as `hasVariant`. */
interface LdProductGroup {
  "@type"?: string | string[];
  name?: string;
  url?: string;
  productGroupID?: string;
  image?: unknown;
  hasVariant?: unknown[];
}

function isType(value: unknown, expected: string): boolean {
  if (typeof value === "string") return value === expected;
  if (Array.isArray(value)) return value.some((entry) => entry === expected);
  return false;
}

export function findProductGroups(blocks: unknown[]): LdProductGroup[] {
  const groups: LdProductGroup[] = [];
  const visit = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const record = node as Record<string, unknown>;
    if (Array.isArray(record["@graph"])) record["@graph"].forEach(visit);
    if (isType(record["@type"], "ProductGroup")) groups.push(record as LdProductGroup);
  };
  blocks.forEach(visit);
  return groups;
}

/**
 * Product links from a listing page. The shop is Astro with no product JSON-LD
 * on the listing, so the catalog is discovered through its own anchors.
 */
export function productLinksFromListing(
  html: string,
  baseUrl: string,
  pathPrefix: string,
): string[] {
  const found = new Set<string>();
  for (const match of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const resolved = absoluteUrl(match[1], baseUrl);
    if (!resolved) continue;
    let path: string;
    let origin: string;
    try {
      const parsed = new URL(resolved);
      path = parsed.pathname;
      origin = parsed.origin;
    } catch {
      continue;
    }
    if (origin !== new URL(baseUrl).origin) continue;
    if (!path.startsWith(pathPrefix)) continue;
    const slug = path.slice(pathPrefix.length).replace(/\/+$/, "");
    if (!slug || slug.includes("/")) continue;
    found.add(`${origin}${pathPrefix}${slug}/`);
  }
  return [...found];
}

function variantRows(
  config: ProductGroupStore,
  group: LdProductGroup,
  requestedUrl: string,
): RawProduct[] {
  const variants = Array.isArray(group.hasVariant) ? (group.hasVariant as LdVariant[]) : [];
  const name = group.name?.trim();
  if (!name || variants.length === 0) return [];

  const rows: RawProduct[] = [];
  for (const variant of variants) {
    const offer = Array.isArray(variant.offers) ? variant.offers[0] : variant.offers;
    if (!offer) continue;
    if (offer.priceCurrency && offer.priceCurrency !== "ARS") continue;

    const price = offer.price != null ? parseArsPrice(offer.price) : null;
    if (price == null || price <= 0) continue;

    const grams = gramsFromWeight(variant.weight);
    const variantUrl = absoluteUrl(variant.url ?? offer.url ?? requestedUrl, config.baseUrl);
    if (!variantUrl) continue;

    rows.push({
      store: config.id,
      external_id:
        variant.sku?.trim() ||
        `${group.productGroupID ?? name}-${grams ?? variant.size ?? rows.length}`,
      name,
      url: variantUrl,
      roaster: config.roaster,
      price,
      image_url: firstImageUrl(group.image, config.baseUrl),
      grams,
      in_stock: inStockFromAvailability(offer.availability),
      free_shipping: null,
      shipping_note: null,
      installments: null,
    });
  }
  return rows;
}

export async function scrapeProductGroupJsonLd(
  config: ProductGroupStore,
  deps: { fetchFn?: FetchFn } = {},
): Promise<RawProduct[]> {
  const { fetchFn } = deps;
  const requestDelayMs = config.requestDelayMs ?? 0;

  let requests = 0;
  const pacedFetch = async (url: string): Promise<string> => {
    if (requests > 0 && requestDelayMs > 0) await delay(requestDelayMs);
    requests += 1;
    return fetchText(url, { fetchFn });
  };

  const listing = await pacedFetch(config.source);
  const urls = productLinksFromListing(listing, config.baseUrl, config.productPath).filter(
    (url) => !config.excludeSlugs?.some((pattern) => pattern.test(url)),
  );

  const rows: RawProduct[] = [];
  for (const url of urls) {
    try {
      const html = await pacedFetch(url);
      const groups = findProductGroups(extractLdJsonBlocks(html));
      for (const group of groups) rows.push(...variantRows(config, group, url));
    } catch {
      continue;
    }
  }
  return dedupeByExternalId(rows);
}
