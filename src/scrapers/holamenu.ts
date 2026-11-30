import { parseArsPrice, parseGrams } from "@/lib/normalize";
import type { RawProduct } from "@/lib/types";
import { fetchText } from "./http";
import { decodeEntities } from "./ldjson";
import type { HolamenuStore } from "./stores";

export interface HolamenuScrapeDeps {
  fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
}

// hola.menu renders the whole carta server-side: each dish is a <div
// class="dish"> whose price span carries every size twice, once as labels
// (`data-hm-vars="250 g|1 kg"`) and once as prices (`data-hm-vprices`).
const DISH = /<div class="dish">([\s\S]*?)(?=<div class="dish">|<\/section>|<\/body>)/g;
const NAME = /<span class="rname">([\s\S]*?)<\/span>/;
const VARS = /data-hm-vars="([^"]*)"/;
const VAR_PRICES = /data-hm-vprices="([^"]*)"/;
const RENDERED_PRICE = /<span class="rprice[^"]*"[^>]*>([\s\S]*?)<\/span>/;

function textOf(html: string | undefined): string {
  return decodeEntities((html ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// The section runs from its heading to the next one; only the coffee section
// carries bags, the rest of the carta is drinks and pastry.
function sectionSlice(html: string, section: string): string {
  const wanted = normalize(section);
  const headings = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
  const start = headings.find((heading) => normalize(textOf(heading[1])).includes(wanted));
  if (!start) return "";
  const from = (start.index ?? 0) + start[0].length;
  const next = headings.find((heading) => (heading.index ?? 0) >= from);
  return html.slice(from, next ? next.index : html.length);
}

function slug(text: string): string {
  return normalize(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function rowsFor(config: HolamenuStore, name: string, vars: string, prices: string): RawProduct[] {
  const sizes = vars.split("|").map((size) => size.trim());
  const amounts = prices.split("|").map((price) => price.trim());
  const rows: RawProduct[] = [];
  for (let index = 0; index < Math.max(sizes.length, amounts.length); index += 1) {
    const grams = parseGrams(sizes[index] ?? "");
    const price = parseArsPrice(amounts[index] ?? "");
    if (grams == null || price == null || price <= 0) continue;
    rows.push({
      store: config.id,
      external_id: `${slug(name)}-${grams}`,
      name: sizes.length > 1 ? `${name} x ${grams >= 1000 ? `${grams / 1000} kg` : `${grams} g`}` : name,
      url: config.source,
      roaster: config.roaster,
      price,
      image_url: null,
      grams,
      in_stock: true,
      free_shipping: null,
      shipping_note: null,
      installments: null,
    });
  }
  return rows;
}

export async function scrapeHolamenu(
  config: HolamenuStore,
  deps: HolamenuScrapeDeps = {},
): Promise<RawProduct[]> {
  const html = await fetchText(config.source, { fetchFn: deps.fetchFn });
  const slice = sectionSlice(html, config.section);

  const rows: RawProduct[] = [];
  for (const dish of slice.matchAll(DISH)) {
    const name = textOf(NAME.exec(dish[1])?.[1]);
    if (!name) continue;
    const vars = VARS.exec(dish[1])?.[1];
    const prices = VAR_PRICES.exec(dish[1])?.[1];
    if (vars && prices) {
      rows.push(...rowsFor(config, name, vars, prices));
      continue;
    }
    const price = parseArsPrice(textOf(RENDERED_PRICE.exec(dish[1])?.[1]));
    if (price == null || price <= 0) continue;
    rows.push({
      store: config.id,
      external_id: slug(name),
      name,
      url: config.source,
      roaster: config.roaster,
      price,
      image_url: null,
      grams: null,
      in_stock: true,
      free_shipping: null,
      shipping_note: null,
      installments: null,
    });
  }
  return rows;
}
