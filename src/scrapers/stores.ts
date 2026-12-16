import type { StoreId } from "@/lib/types";

export interface StoreBase {
  id: StoreId;
  roaster: string;
  baseUrl: string;
  refreshMinutes: number;
  excludeCategories?: readonly string[];
  shippingPolicy?: string;
  /**
   * Spend in ARS that unlocks free shipping. Only set it when one number holds
   * for the whole country: a CABA/interior split cannot become a single gap.
   */
  freeShippingFrom?: number;
  installmentsPolicy?: string;
}

export interface WooApiStore extends StoreBase {
  platform: "woocommerce-api";
  source: string;
  // Some products ship a packaging weight in the API that is not the coffee
  // weight; map their external id (sku/slug) to the real grammage.
  gramsOverrides?: Readonly<Record<string, number>>;
  // Coffee-only Store API categories also list a few non-coffee items (milk,
  // syrups); match their url slugs to drop them.
  excludeSlugs?: readonly RegExp[];
  // Shops that spell the bag size in words instead of numbers ("Café Kenia x
  // Cuarto"): map the word to its grammage when parseGrams cannot.
  nameGrams?: readonly { pattern: RegExp; grams: number }[];
  // Brand suffix repeated in every product name ("... | flat&white Argentina").
  nameSuffix?: RegExp;
}

// Shops on a custom stack: one listing page of <article> cards holding the
// name, the price and the bag size.
export interface HtmlCardsStore extends StoreBase {
  platform: "html-cards";
  source: string;
  pagination?: { kind: "query"; param: string };
  excludeSlugs?: readonly RegExp[];
}

export type WooHtmlDiscovery =
  | { kind: "sitemap"; sitemapUrl: string }
  | { kind: "archive"; listingUrl: string };

export interface WooHtmlStore extends StoreBase {
  platform: "woocommerce-html";
  discovery: WooHtmlDiscovery;
  requestDelayMs: number;
}

export type TiendanubePagination =
  | { kind: "query"; param: string }
  | { kind: "path" };

export interface TiendanubeStore extends StoreBase {
  platform: "tiendanube";
  source: string;
  pagination: TiendanubePagination;
  gramsFromSku?: RegExp;
  // Multi-packs whose pack count only lives in the description (the name says
  // "Packs 70grs c/u"): map the url slug to the real total grammage.
  gramsOverrides?: Readonly<Record<string, number>>;
  // Tiendanube stores without a coffee-only category list subscriptions, gift
  // cards or courses inside the same catalog; match their url slugs to drop them.
  excludeSlugs?: readonly RegExp[];
}

export interface MercadoLibreStore extends StoreBase {
  platform: "mercadolibre";
  source: string;
  requestDelayMs: number;
  expectCoverage?: boolean;
  fallbackSource?: string;
}

// Shops that publish `schema.org/ProductGroup`: one page per coffee, one
// `hasVariant` per bag size with its own weight, price and availability.
export interface ProductGroupStore extends StoreBase {
  platform: "product-group-jsonld";
  source: string;
  /** URL prefix that identifies a product page on the listing. */
  productPath: string;
  excludeSlugs?: readonly RegExp[];
  requestDelayMs?: number;
}

export type StoreConfig =
  | WooApiStore
  | WooHtmlStore
  | TiendanubeStore
  | MercadoLibreStore
  | HtmlCardsStore
  | ProductGroupStore;

const CAFE_DELIRANTE_EXCLUDES = [
  "Accesorios",
  "Maquinas de Café",
  "Filtros de Café",
  "Molinillos de Café",
  "Suscripciones",
] as const;

const COFIJAUS_EXCLUDES = ["Cursos", "Pasteleria", "Box", "Té"] as const;

// The Drip Bag is a box of 10 x 16.5 g sachets (165 g of coffee), but the API
// reports the box's shipping weight (0.5 kg), which would sort it as the
// cheapest per-kg coffee on the site. Combo totals no longer need overrides:
// gramsFromDescription reads them from the store's own description.
const COFIJAUS_GRAMS_OVERRIDES: Readonly<Record<string, number>> = {
  DRIP7: 165,
};

// The Box 3 Cafés description repeats each coffee's weight after stating the
// total ("La box incluye 350 g ... Panamá 100 g, Etiopía 125 g y Colombia
// 125 g"), so the description sum quadruples the real 350 g bag.
const FLATWHITE_GRAMS_OVERRIDES: Readonly<Record<string, number>> = {
  "3-cafes-de-especialidad": 350,
};

export const STORES: readonly StoreConfig[] = [
  {
    id: "cafedelirante",
    platform: "woocommerce-api",
    roaster: "Café Delirante",
    baseUrl: "https://cafedelirante.com.ar",
    source: "https://cafedelirante.com.ar/wp-json/wc/store/v1/products?per_page=100",
    shippingPolicy: "Envío gratis desde $80.000",
    freeShippingFrom: 80000,
    refreshMinutes: 60,
    excludeCategories: CAFE_DELIRANTE_EXCLUDES,
  },
  {
    id: "cofijaus",
    platform: "woocommerce-api",
    roaster: "Cofi Jaus",
    baseUrl: "https://cofijaus.com.ar",
    source: "https://cofijaus.com.ar/wp-json/wc/store/v1/products?per_page=100",
    shippingPolicy: "Envío gratis desde $100.000",
    freeShippingFrom: 100000,
    refreshMinutes: 60,
    excludeCategories: COFIJAUS_EXCLUDES,
    gramsOverrides: COFIJAUS_GRAMS_OVERRIDES,
  },
  {
    id: "ruffocoffee",
    platform: "woocommerce-api",
    roaster: "Ruffo Coffee",
    baseUrl: "https://ruffocoffee.com",
    // The shop publishes 62 Store API products (gear, machines, courses); the
    // coffee category 566 is the only one this site prices.
    source: "https://ruffocoffee.com/wp-json/wc/store/v1/products?per_page=100&category=566",
    refreshMinutes: 60,
    shippingPolicy: "Envío gratis desde $150.000",
    freeShippingFrom: 150000,
    installmentsPolicy: "3 cuotas sin interés",
    // The coffee category also lists an oat milk.
    excludeSlugs: [/^leche-/],
  },
  {
    id: "flatnwhite",
    platform: "woocommerce-api",
    roaster: "Flat & White",
    baseUrl: "https://flatnwhite.com",
    // The 2026 redesign dropped the WooCommerce JSON-LD that the HTML scraper
    // relied on, so the Store API is the only structured source left. Category
    // 17 is the coffee category: machines, grinders and accessories live in
    // their own categories.
    source: "https://flatnwhite.com/wp-json/wc/store/v1/products?per_page=100&category=17",
    shippingPolicy: "Envío gratis desde $90.000",
    freeShippingFrom: 90000,
    refreshMinutes: 60,
    nameSuffix: /\s*[|·-]\s*flat\s*&?\s*white.*$/i,
    gramsOverrides: FLATWHITE_GRAMS_OVERRIDES,
  },
  {
    id: "indigoroasters",
    platform: "tiendanube",
    roaster: "Indigo Coffee Roasters",
    baseUrl: "https://indigoroasters.com",
    source: "https://indigoroasters.com/productos/",
    pagination: { kind: "query", param: "page" },
    // The shop lists its barista courses and thermal cups next to the coffee;
    // pricing them per kg put a $127.500/kg "coffee" at the top of the ranking.
    excludeSlugs: [/^(curso|vaso-termico)/],
    shippingPolicy: "Envíos gratis en 48 hs",
    refreshMinutes: 60,
  },
  {
    id: "momotostadores",
    platform: "tiendanube",
    roaster: "Momo Tostadores",
    baseUrl: "https://www.momotostadores.com",
    source: "https://www.momotostadores.com/productos/",
    pagination: { kind: "path" },
    // Brewing gear (scales, dripper, filters, grinder) shares the catalog with
    // the coffee; the name-based grammage turned a 139 g scale into a coffee.
    excludeSlugs: [/^(balanza|cafetera|dripper|filtros?-papel|jarra|molinillo)/],
    shippingPolicy: "Envío gratis desde $77.000",
    freeShippingFrom: 77000,
    installmentsPolicy: "3 cuotas sin interés",
    refreshMinutes: 60,
  },
  {
    id: "bunatostadores",
    platform: "tiendanube",
    roaster: "Buna Tostadores",
    baseUrl: "https://bunatostadores.com.ar",
    source: "https://bunatostadores.com.ar/productos/",
    pagination: { kind: "query", param: "page" },
    // The catalog mixes the coffee with brewers, filters, kettles, tampers,
    // scales, cups and merch; with a name-based grammage they showed up as
    // $200.000+/kg "coffees". Every "combo-*" slug bundles a brewer or a moka
    // pot with the coffee, so its per-kg price is not a coffee price either.
    excludeSlugs: [
      /^(balanza|cafetera|combo|distribuidor|dripper|filtros?|knock|licor|molino|pantalla|pava|pitcher|prensa|remera|server|soporte|tamper|wdt)/,
    ],
    installmentsPolicy: "3 cuotas sin interés desde $130.000",
    refreshMinutes: 60,
  },
  {
    id: "fuegotostadores",
    platform: "tiendanube",
    roaster: "Fuego Tostadores",
    baseUrl: "https://fuegotostadores.com",
    source: "https://fuegotostadores.com/productos/",
    pagination: { kind: "query", param: "page" },
    // Courses, workshops, coffee subscriptions, oat milk, Chemex filters, a
    // French press, a kettle, gift cards and Urnex cleaning products are all
    // listed as products. The "barista-integral-*" slug is the Saturday
    // edition of the barista course.
    excludeSlugs: [
      /^(cafetera|cepillo|curso|taller|barista-integral|suscripcion|filtros-chemex|oatly|prensa-francesa|pava|gift-card|urnex)/,
    ],
    shippingPolicy: "Envío gratis desde $82.000",
    freeShippingFrom: 82000,
    refreshMinutes: 60,
  },
  {
    id: "modobarista",
    platform: "tiendanube",
    roaster: "Modo Barista",
    baseUrl: "https://www.modobarista.com",
    source: "https://www.modobarista.com/cafe-especialidad/",
    pagination: { kind: "query", param: "page" },
    gramsFromSku: /(125|250|500)$/,
    shippingPolicy: "Envío gratis desde $150.000",
    freeShippingFrom: 150000,
    refreshMinutes: 60,
  },
  {
    id: "kapselmaker",
    platform: "tiendanube",
    roaster: "Kapselmaker",
    baseUrl: "https://kapselmaker.com",
    source: "https://kapselmaker.com/productos/",
    pagination: { kind: "query", param: "page" },
    // A dulce de leche liqueur is the only non-pod item in the capsule catalog.
    excludeSlugs: [/^licor/],
    shippingPolicy:
      "Envío gratis en CABA desde $60.000 · AMBA desde $70.000 · interior desde $90.000",
    installmentsPolicy: "3 cuotas sin interés desde $160.000",
    refreshMinutes: 60,
  },
  {
    id: "johnandjoe",
    platform: "tiendanube",
    roaster: "John & Joe",
    baseUrl: "https://johnandjoe.com.ar",
    source: "https://johnandjoe.com.ar/productos/",
    pagination: { kind: "query", param: "page" },
    // The Moka brewers share the catalog with "Brazil Moka", a coffee variety,
    // so only the cafetera-* slugs are gear.
    excludeSlugs: [/^cafetera-moka/],
    // The box holds 13 packs of 70 g; the name only says "(Packs 70grs c/u)".
    gramsOverrides: {
      "combo-de-coleccion-todos-nuestros-origenes-packs-70grs-c-u": 910,
    },
    shippingPolicy: "Envío gratis en CABA desde $105.000 · GBA desde $135.000",
    refreshMinutes: 60,
  },
  {
    id: "chiquitito",
    platform: "tiendanube",
    roaster: "Chiquitito Café",
    baseUrl: "https://chiquitito.cafe",
    source: "https://chiquitito.cafe/especialidad/",
    pagination: { kind: "query", param: "page" },
    refreshMinutes: 60,
  },
  {
    id: "republicadelcafe",
    platform: "tiendanube",
    roaster: "República del Café",
    baseUrl: "https://www.republicadelcafe.com.ar",
    source: "https://www.republicadelcafe.com.ar/cafe-tostado-natural/",
    pagination: { kind: "query", param: "page" },
    refreshMinutes: 60,
  },
  {
    id: "puertoblest",
    platform: "tiendanube",
    roaster: "Puerto Blest",
    baseUrl: "https://www.cafepuertoblest.com",
    source: "https://www.cafepuertoblest.com/productos/",
    pagination: { kind: "query", param: "page" },
    refreshMinutes: 60,
    // /productos/ is the only catalog (there is no coffee-only category):
    // Blest Club subscriptions, the gift card and the courses sit next to the
    // 18 coffees.
    excludeSlugs: [
      /^suscripcion-/,
      /^giftcard-/,
      /^perfeccionamiento-/,
      /^brewing-/,
      /^barista-skills-/,
    ],
    shippingPolicy: "Envío gratis desde $65.000",
    freeShippingFrom: 65000,
  },
  {
    id: "brunobrown",
    platform: "tiendanube",
    roaster: "Bruno Brown Café",
    baseUrl: "https://www.brunobrowncafebsas.com.ar",
    // /productos/ is the whole catalog: per-origin coffees in 250 g/500 g/1 kg
    // plus 3 "Combo Inicio" boxes.
    source: "https://www.brunobrowncafebsas.com.ar/productos/",
    pagination: { kind: "query", param: "page" },
    shippingPolicy: "Envío gratis desde $99.999",
    freeShippingFrom: 99999,
    refreshMinutes: 60,
    // The combos state the bag size in the name but their JSON-LD weight is
    // neither the bag size nor the box total ("Combo Inicio 250gr" = 2 x 250 g
    // ships as 0.5 kg, while "Combo Inicio 500gr" ships as 0.5 kg too), so they
    // cannot be priced per kg reliably.
    excludeSlugs: [/^combo-/],
  },
  {
    id: "mistizal",
    platform: "tiendanube",
    roaster: "Mistizal",
    baseUrl: "https://mistizalcafe.com",
    source: "https://mistizalcafe.com/productos/",
    pagination: { kind: "query", param: "page" },
    refreshMinutes: 60,
    // /productos/ is the whole catalog: the two COLECCIÓN subscriptions, the
    // Oatly milks and the "El Café es un Poema" t-shirt sit next to the bags.
    excludeSlugs: [/^coleccion-/, /^oatly-/, /^remera-/],
    shippingPolicy: "Envío gratis desde $70.000 en CABA y GBA",
  },
  {
    id: "caferegistrado",
    platform: "tiendanube",
    roaster: "Café Registrado",
    baseUrl: "https://www.caferegistrado.com",
    source: "https://www.caferegistrado.com/cafe/",
    pagination: { kind: "query", param: "page" },
    refreshMinutes: 60,
    // The drip bags are single-serve filters that state no grammage in the
    // name, in the description or in the LD weight, so they cannot be priced
    // per kg. Everything else in /cafe/ is a 250 g bag.
    excludeSlugs: [/^drip-bag-/],
    shippingPolicy: "Envíos gratis en CABA desde $50.000",
  },
  {
    id: "perseverancia",
    platform: "woocommerce-api",
    roaster: "Perseverancia Tostadores",
    baseUrl: "https://perseveranciatostadores.com.ar",
    // "Cafe de origen" holds every coffee the shop sells: five quarter-kilo
    // bags and their 1 kg counterparts.
    source:
      "https://perseveranciatostadores.com.ar/wp-json/wc/store/v1/products?per_page=100&category=79",
    refreshMinutes: 60,
    // The Store API ships no weight and the names spell the size in words.
    nameGrams: [{ pattern: /\bcuartos?\b/i, grams: 250 }],
  },
  {
    id: "mieltostadores",
    platform: "html-cards",
    roaster: "Miel Tostadores",
    baseUrl: "https://mieltostadores.com",
    source: "https://mieltostadores.com/tienda/cafes",
    pagination: { kind: "query", param: "page" },
    refreshMinutes: 360,
    // The degustación boxes state 125 g in the name while the box totals
    // 250 g/500 g, so the name cannot price them per kg.
    excludeSlugs: [/^pack-degustacion-/],
    shippingPolicy: "Envío gratis a todo el país desde 2 kg · en CABA desde $15.000",
  },
  {
    id: "manifiesto",
    platform: "woocommerce-api",
    roaster: "Manifiesto",
    baseUrl: "https://manifiestocafe.com.ar",
    // "Café por origen" holds the 13 coffee bags (250 g and 1 kg under a
    // Presentación attribute) plus the Navidad box. Gear, matcha, merch and
    // subscriptions live in their own categories.
    source:
      "https://manifiestocafe.com.ar/wp-json/wc/store/v1/products?per_page=100&category=38",
    shippingPolicy: "Envío gratis desde $110.000",
    freeShippingFrom: 110000,
    refreshMinutes: 60,
    // The Christmas box is a gift set with no Presentación attribute, so its
    // only row would carry no grammage.
    excludeSlugs: [/^mfstobox/],
  },
  {
    id: "indiosverdes",
    platform: "mercadolibre",
    roaster: "Café Indios Verdes",
    baseUrl: "https://listado.mercadolibre.com.ar/tienda/cafe-indios-verdes/",
    source: "https://listado.mercadolibre.com.ar/tienda/cafe-indios-verdes/",
    fallbackSource: "https://www.mercadolibre.com.ar/tienda/cafe-indios-verdes",
    refreshMinutes: 360,
    requestDelayMs: 3000,
    expectCoverage: true,
  },
  {
    id: "drupa",
    platform: "mercadolibre",
    roaster: "Drupa",
    baseUrl: "https://www.mercadolibre.com.ar/pagina/tiendafundador",
    source: "https://www.mercadolibre.com.ar/pagina/tiendafundador",
    refreshMinutes: 360,
    requestDelayMs: 3000,
  },
  {
    id: "elclubdelcafe",
    platform: "product-group-jsonld",
    roaster: "El Club del Café",
    baseUrl: "https://elclubdelcafe.com.ar",
    source: "https://elclubdelcafe.com.ar/cafe/",
    productPath: "/productos/",
    refreshMinutes: 60,
    requestDelayMs: 800,
    // A combo mixes bags of different sizes in one price, so it has no single
    // grammage to compare per kg.
    excludeSlugs: [/^combo-/],
    shippingPolicy: "Envío gratis desde $60.000",
    freeShippingFrom: 60000,
  },
];

export function getStore(id: StoreId): StoreConfig {
  const store = STORES.find((entry) => entry.id === id);
  if (!store) throw new Error(`Unknown store: ${id}`);
  return store;
}
