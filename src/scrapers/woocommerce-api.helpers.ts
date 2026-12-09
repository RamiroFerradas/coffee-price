import { decodeHtmlEntities, parseArsPrice, parseGrams } from "@/lib/normalize";
import type { RawProduct } from "@/lib/types";
import { fetchText, type FetchFn } from "./http";
import type { WooApiStore } from "./stores";
import type {
  WooAttribute,
  WooAttributeTerm,
  WooPrices,
  WooProduct,
} from "./woocommerce-api.types";

// Store API prices are integers in `currency_minor_unit` units (e.g. "7310000"
// with unit 2 is $73.100); shops configured with minor unit 0 already send pesos.
export function wooPrice(prices?: WooPrices): number | null {
  if (!prices) return null;
  const parsed = parseArsPrice(prices.price ?? "");
  if (parsed == null) return null;
  const minor = prices.currency_minor_unit;
  return typeof minor === "number" && minor > 0 ? Math.round(parsed / 10 ** minor) : parsed;
}

// Some shops publish a `price` that no checkout charges: Cofi Jaus returns
// exactly half the real price (4825000 for a 9650000 bag, 2625000 for a
// 5250000 one) on variable products, whether or not they are on sale, while
// the product page shows the `regular_price`/`sale_price` pair. That trio is
// internally inconsistent — a real sale sets `on_sale` and stores the sale
// price in `price` — so when `price` matches neither the regular price nor the
// sale price, the pair is the trustworthy source: the sale price when it is a
// real discount, otherwise the regular price.
export function wooEffectivePrice(product: WooProduct): number | null {
  const prices = product.prices;
  const price = wooPrice(prices);
  if (price == null) return null;

  const regular = wooPrice({
    price: prices?.regular_price,
    currency_minor_unit: prices?.currency_minor_unit,
  });
  const sale = wooPrice({
    price: prices?.sale_price,
    currency_minor_unit: prices?.currency_minor_unit,
  });

  if (price === regular) return price;
  if (sale != null && sale > 0 && sale < (regular ?? Infinity) && price === sale) {
    return price;
  }

  if (sale != null && sale > 0 && (regular == null || sale < regular)) return sale;
  if (regular != null && regular > 0) return regular;
  return price;
}

export function isExcluded(product: WooProduct, excludeCategories?: readonly string[]): boolean {
  if (!excludeCategories || excludeCategories.length === 0) return false;
  return (product.categories ?? []).some((category) =>
    category.name ? excludeCategories.includes(category.name) : false,
  );
}

export function baseExternalId(product: WooProduct): string {
  const sku = product.sku?.trim();
  if (sku) return sku;
  if (product.slug) return product.slug;
  return String(product.id ?? "");
}

const FREE_SHIPPING_THRESHOLD = /MAYORES\s*A\s*\$?\s*([\d.]+)/i;

function shippingNoteFromDescription(text?: string): string | null {
  if (!text) return null;
  const threshold = FREE_SHIPPING_THRESHOLD.exec(text.replace(/<[^>]+>/g, ""))?.[1];
  return threshold ? `Envío gratis desde $${threshold}` : null;
}

function productName(config: WooApiStore, product: WooProduct): string {
  const name = decodeHtmlEntities(product.name ?? "");
  return config.nameSuffix ? name.replace(config.nameSuffix, "").trim() : name;
}

function buildRow(
  config: WooApiStore,
  product: WooProduct,
  fields: {
    external_id: string;
    price: number;
    grams: number | null;
    url: string;
    image_url: string | null;
    in_stock: boolean;
  },
): RawProduct {
  return {
    store: config.id,
    external_id: fields.external_id,
    name: productName(config, product),
    url: fields.url,
    roaster: config.roaster,
    price: fields.price,
    image_url: fields.image_url,
    grams: fields.grams,
    in_stock: fields.in_stock,
    free_shipping: null,
    shipping_note: shippingNoteFromDescription(product.short_description),
    installments: null,
  };
}

export async function fetchVariation(
  detailBase: string,
  id: number,
  fetchFn?: FetchFn,
): Promise<WooProduct | null> {
  try {
    const text = await fetchText(`${detailBase}/${id}`, { fetchFn });
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object") return parsed as WooProduct;
    return null;
  } catch {
    return null;
  }
}

// Shops name the weight attribute differently ("Elegí el Peso", "Tamaño"),
// and the variation refs echo that exact name; compare normalized names
// instead of hardcoding a "peso" match, which missed "Tamaño" stores.
function attributeName(name?: string): string {
  return (name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export async function expandWeights(
  config: WooApiStore,
  product: WooProduct,
  peso: WooAttribute,
  detailBase: string,
  fetchFn?: FetchFn,
): Promise<RawProduct[] | null> {
  const terms = peso.terms ?? [];
  const refs = product.variations ?? [];
  if (terms.length === 0 || refs.length === 0) return null;

  const weightName = attributeName(peso.name);
  const isWeightAttribute = (name?: string): boolean =>
    /peso/i.test(name ?? "") || (weightName !== "" && attributeName(name) === weightName);

  const rows: RawProduct[] = [];
  for (const term of terms) {
    const ref = refs.find((candidate) =>
      (candidate.attributes ?? []).some(
        (attribute) =>
          isWeightAttribute(attribute.name) && attribute.value === term.slug,
      ),
    );
    if (ref?.id == null) continue;
    const variation = await fetchVariation(detailBase, ref.id, fetchFn);
    if (!variation) continue;
    const price = wooEffectivePrice(variation);
    if (price == null || price <= 0) continue;
    const externalId = `${baseExternalId(product)}-${parseGrams(term.name ?? "") ?? ref.id}`;
    rows.push(
      buildRow(config, product, {
        external_id: externalId,
        price,
        grams: parseGrams(term.name ?? ""),
        url: variation.permalink ?? product.permalink ?? "",
        image_url: variation.images?.[0]?.src ?? product.images?.[0]?.src ?? null,
        in_stock: variation.is_in_stock ?? true,
      }),
    );
  }
  return rows.length > 0 ? rows : null;
}

export function weightAttribute(product: WooProduct): WooAttribute | undefined {
  return (product.attributes ?? []).find(
    (attribute) =>
      /peso/i.test(attribute.name ?? "") ||
      /peso/i.test(attribute.taxonomy ?? "") ||
      (attribute.terms ?? []).some((term) => parseGrams(term.name ?? "") != null),
  );
}

function gramsFromAttribute(attribute?: WooAttribute): number | null {
  const terms = attribute?.terms ?? [];
  const parseable = (term: WooAttributeTerm) => parseGrams(term.name ?? "") != null;
  const preferred = terms.find((term) => term.default && parseable(term)) ?? terms.find(parseable);
  return preferred ? parseGrams(preferred.name ?? "") : null;
}

// WooCommerce stores the weight in the shop's weight unit (kg by default), not
// JSON-LD's unitCode, so values like "0.25" mean 250 g.
function gramsFromWooWeight(weight: unknown): number | null {
  const value = typeof weight === "number" ? weight : Number.parseFloat(String(weight ?? ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 1000);
}

// Shops that spell the bag size in words need an explicit alias: "Café Kenia
// x Cuarto" is a quarter kilo, which parseGrams cannot read because it only
// understands numbers followed by a unit.
function gramsFromName(config: WooApiStore, name?: string): number | null {
  if (!name) return null;
  return config.nameGrams?.find((entry) => entry.pattern.test(name))?.grams ?? null;
}

const WEIGHT_AMOUNT = /(\d+(?:[.,]\d+)?)\s*(kgs?|kilos?|grs?|gramos?|g)\b/gi;
function amountToGrams(amount: string, unit: string): number | null {
  const value = Number.parseFloat(amount.replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) return null;
  return /^\s*k/i.test(unit) ? value * 1000 : value;
}

// A combo's name states the weight of EACH coffee (e.g. "COMBO 250 GRS" with
// description "Incluye 250grs de Brasil + 250grs de Bolivia" = 500 g of coffee
// in total), and some shops ship sachet boxes ("Caja x 10 sobres de 16,5gr").
// Both state the real total in the description, which beats the name.
export function gramsFromDescription(description?: string | null): number | null {
  if (!description) return null;

  const text = decodeHtmlEntities(description);
  const sachets = /(\d+)\s*sobres?\s*de\s*(\d+(?:[.,]\d+)?)\s*g/i.exec(text);
  if (sachets) {
    const count = Number.parseInt(sachets[1] ?? "", 10);
    const perSachet = amountToGrams(sachets[2] ?? "", "g");
    if (count > 0 && perSachet != null) return Math.round(count * perSachet);
  }

  if (!/\bincluye\b/i.test(text)) return null;
  const amounts = [...text.matchAll(WEIGHT_AMOUNT)];
  if (amounts.length < 2) return null;
  let total = 0;
  let found = 0;
  for (const match of amounts) {
    const grams = amountToGrams(match[1] ?? "", match[2] ?? "");
    if (grams == null) continue;
    total += grams;
    found += 1;
  }
  return found >= 2 && total > 0 ? Math.round(total) : null;
}

export function parentRow(config: WooApiStore, product: WooProduct, peso?: WooAttribute): RawProduct | null {
  const price = wooEffectivePrice(product);
  if (price == null || price <= 0) return null;

  // Some shops (e.g. Cofi Jaus) encode grammage in the product name instead of a
  // weight attribute; combo quantities and sachet boxes state the real total in
  // the description, and the API weight is the last resort. A store-level
  // override wins over all of them for products whose API weight is a shipping
  // weight.
  const override = config.gramsOverrides?.[baseExternalId(product)];
  const grams =
    override ??
    gramsFromAttribute(peso) ??
    gramsFromDescription(product.description) ??
    parseGrams(product.name ?? "") ??
    gramsFromName(config, product.name) ??
    gramsFromWooWeight(product.weight);

  return buildRow(config, product, {
    external_id: baseExternalId(product),
    price,
    grams,
    url: product.permalink ?? "",
    image_url: product.images?.[0]?.src ?? null,
    in_stock: true,
  });
}
