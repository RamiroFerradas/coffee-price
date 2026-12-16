import type { StoreShipping } from "@/lib/types";
import { fetchText } from "./http";
import type { StoreConfig } from "./stores";

const MIN_THRESHOLD = 1000;

const REGIONAL_RE =
  /\b(caba|gba|amba|interior|resto del pa[ií]s|capital federal|gran buenos aires)\b/i;
const FINANCING_RE = /\b(cuotas?|inter[eé]s|off|descuento)\b|%/i;

// Each pattern pairs a free-shipping phrase with a spend amount in the way
// Argentine stores usually write it in their header, cart bar or product page.
const THRESHOLD_PATTERNS: readonly { pattern: RegExp; needsEnvioContext: boolean }[] = [
  {
    pattern:
      /\benv[ií]os?\s+gratis\b[^$.;%]{0,40}?(?:desde|a\s+partir\s+de|superando\s+los?|(?:(?:por|en)\s+)?compras\s+(?:mayores|superiores|desde)\s*(?:a\s+)?|compras\s+desde|superiores\s+a|mayores\s+a|>\s*)\s*\$?\s*(\d[\d.,]*)/gi,
    needsEnvioContext: false,
  },
  {
    pattern: /\bgratis\s+a\s+partir\s+de\s*\$?\s*(\d[\d.,]*)/gi,
    needsEnvioContext: true,
  },
  {
    pattern: /\bgratis\s+superando\s+los?\s*\$?\s*(\d[\d.,]*)/gi,
    needsEnvioContext: true,
  },
  {
    pattern:
      /\$\s*(\d[\d.,]*)\s*(?:m[áa]s\s+)?(?:para|de\s+tener|del)\s+(?:el\s+)?env[ií]o\s+gratis\b/gi,
    needsEnvioContext: false,
  },
];

function visibleText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&gt;/gi, ">")
    .replace(/&lt;/gi, "<")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#0*39;/gi, "'")
    .replace(/&aacute;/gi, "á")
    .replace(/&eacute;/gi, "é")
    .replace(/&iacute;/gi, "í")
    .replace(/&oacute;/gi, "ó")
    .replace(/&uacute;/gi, "ú")
    .replace(/&ntilde;/gi, "ñ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/\s+/g, " ")
    .trim();
}

function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/\./g, "").replace(/,.*$/, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value >= MIN_THRESHOLD ? value : null;
}

function formatAmount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Read the free-shipping spend threshold a store publishes on its own page.
 * Returns null when the page shows no amount, or only a regional/weight-based
 * rule, because a single national number is the only safe card claim.
 */
export function extractShippingFromHtml(html: string): StoreShipping | null {
  const text = visibleText(html);
  const candidates: { index: number; threshold: number }[] = [];

  for (const { pattern, needsEnvioContext } of THRESHOLD_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (needsEnvioContext && !/env[ií]o/i.test(text.slice(Math.max(0, start - 240), start))) {
        continue;
      }
      // Regional qualifiers sit inside the phrase or right after the amount
      // ("... $70.000 (CABA y GBA)"); reject the whole match, never downgrade it.
      // Installment promos can follow an unrelated "Envío Gratis" banner.
      const after = text.slice(end, end + 40);
      if (REGIONAL_RE.test(`${match[0]} ${after}`)) continue;
      if (FINANCING_RE.test(match[0])) continue;
      const threshold = parseAmount(match[1]);
      if (threshold === null) continue;
      candidates.push({ index: start, threshold });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.index - b.index);
  const threshold = candidates[0].threshold;
  return {
    freeShippingFrom: threshold,
    shippingPolicy: `Envío gratis desde $${formatAmount(threshold)}`,
  };
}

export type ShippingTextFetcher = (url: string) => Promise<string>;

const defaultFetcher: ShippingTextFetcher = (url) =>
  fetchText(url, { timeoutMs: 10_000, retryDelaysMs: [] });

function sameOriginProductUrl(store: StoreConfig, productUrl: string | null): string | null {
  if (!productUrl) return null;
  try {
    const product = new URL(productUrl);
    const base = new URL(store.baseUrl);
    if (product.origin !== base.origin) return null;
    return product.href;
  } catch {
    return null;
  }
}

/**
 * Extract shipping metadata for a store: homepage first, then the first
 * product page when the home has no threshold. Any failure returns null so the
 * caller keeps its static fallback.
 */
export async function detectStoreShipping(
  store: StoreConfig,
  productUrl: string | null,
  fetcher: ShippingTextFetcher = defaultFetcher,
): Promise<StoreShipping | null> {
  if (store.platform === "mercadolibre") return null;

  const urls = [store.baseUrl];
  const productHref = sameOriginProductUrl(store, productUrl);
  if (productHref && productHref !== store.baseUrl) urls.push(productHref);

  for (const url of urls) {
    try {
      const html = await fetcher(url);
      const extracted = extractShippingFromHtml(html);
      if (extracted) return extracted;
    } catch {
      // Network/HTTP error on one URL falls through to the next candidate.
    }
  }
  return null;
}
