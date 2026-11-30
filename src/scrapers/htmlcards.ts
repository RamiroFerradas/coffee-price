import { parseArsPrice, parseGrams } from "@/lib/normalize";
import type { RawProduct } from "@/lib/types";
import { fetchText } from "./http";
import { absoluteUrl, decodeEntities } from "./ldjson";
import type { HtmlCardsStore } from "./stores";

export interface HtmlCardsScrapeDeps {
  fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
}

// Custom shops (Miel Tostadores runs a Laravel + Livewire store) render one
// listing page of <article> cards: the product link, an h3 with the name, the
// current price and, when the shop publishes it, the bag size.
const CARD = /<article\b([\s\S]*?)(?=<article\b|<\/main>|<\/body>)/g;
const HREF = /href="(https?:\/\/[^"]+)"/;
const NAME = /<h3\b[^>]*>([\s\S]*?)<\/h3>/;
const IMAGE = /<img\b[^>]*\bsrc="([^"]+)"/i;
const PRICE = /\$\s?[\d.]{3,}(?:,\d{2})?/;
const SIZE_CELL = />[^<]*?(\d+(?:[.,]\d+)?\s?(?:kgs?|grs?|gramos?|g))\s*</i;

function textOf(html: string | undefined): string {
  return decodeEntities((html ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function slugOf(url: string): string {
  return (url.split(/[?#]/)[0].split("/").filter(Boolean).pop() ?? "").toLowerCase();
}

export async function scrapeHtmlCards(
  config: HtmlCardsStore,
  deps: HtmlCardsScrapeDeps = {},
): Promise<RawProduct[]> {
  const rows = new Map<string, RawProduct>();
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const html = await fetchText(pageUrl(config, page), { fetchFn: deps.fetchFn });
    const found = rowsFromPage(config, html);
    const before = rows.size;
    for (const row of found) if (!rows.has(row.external_id)) rows.set(row.external_id, row);
    // The shop repeats the last page for any page past the end.
    if (rows.size === before) break;
  }
  return [...rows.values()];
}

const MAX_PAGES = 5;

function pageUrl(config: HtmlCardsStore, page: number): string {
  if (page === 1 || !config.pagination) return config.source;
  const url = new URL(config.source);
  url.searchParams.set(config.pagination.param, String(page));
  return url.toString();
}

function rowsFromPage(config: HtmlCardsStore, html: string): RawProduct[] {
  const origin = new URL(config.baseUrl).origin;

  const rows: RawProduct[] = [];
  for (const card of html.matchAll(CARD)) {
    const body = card[1];
    const href = HREF.exec(body)?.[1];
    if (!href || !href.startsWith(origin)) continue;
    const slug = slugOf(href);
    if (config.excludeSlugs?.some((pattern) => pattern.test(slug))) continue;

    const name = textOf(NAME.exec(body)?.[1]);
    const price = parseArsPrice(PRICE.exec(body)?.[0] ?? "");
    if (!name || price == null || price <= 0) continue;

    rows.push({
      store: config.id,
      external_id: slug,
      name,
      url: href.split(/[?#]/)[0],
      roaster: config.roaster,
      price,
      image_url: absoluteUrl(IMAGE.exec(body)?.[1], config.baseUrl),
      // The published size label is the bag size; the page name may omit it.
      grams: parseGrams(textOf(SIZE_CELL.exec(body)?.[1])) ?? parseGrams(name),
      in_stock: true,
      free_shipping: null,
      shipping_note: null,
      installments: null,
    });
  }
  return rows;
}
