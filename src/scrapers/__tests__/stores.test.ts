import { describe, expect, it } from "vitest";
import type { StoreId } from "@/lib/types";
import { STORES, getStore, type TiendanubeStore, type WooApiStore } from "../stores";

describe("STORES registry", () => {
  it("contains one config per store id", () => {
    expect(STORES.map((s) => s.id).sort()).toEqual([
      "brunobrown",
      "bunatostadores",
      "cafedelirante",
      "caferegistrado",
      "chiquitito",
      "cofijaus",
      "drupa",
      "elclubdelcafe",
      "flatnwhite",
      "fuegotostadores",
      "indigoroasters",
      "indiosverdes",
      "johnandjoe",
      "kapselmaker",
      "manifiesto",
      "mieltostadores",
      "mistizal",
      "modobarista",
      "momotostadores",
      "perseverancia",
      "puertoblest",
      "republicadelcafe",
      "ruffocoffee",
    ] satisfies StoreId[]);
  });

  it("gives every store a roaster, baseUrl and positive refresh interval", () => {
    for (const store of STORES) {
      expect(store.roaster.length).toBeGreaterThan(0);
      expect(store.baseUrl).toMatch(/^https:\/\//);
      expect(store.refreshMinutes).toBeGreaterThan(0);
    }
  });

  it("configures cafedelirante as woocommerce-api against the Store API", () => {
    const store = getStore("cafedelirante");
    expect(store.platform).toBe("woocommerce-api");
    expect(store).toMatchObject({
      roaster: "Café Delirante",
      baseUrl: "https://cafedelirante.com.ar",
      refreshMinutes: 60,
      source: "https://cafedelirante.com.ar/wp-json/wc/store/v1/products?per_page=100",
      excludeCategories: expect.arrayContaining(["Accesorios", "Suscripciones"]),
    });
  });

  it("configures cofijaus as woocommerce-api scoped to the coffee categories", () => {
    const store = getStore("cofijaus");
    expect(store.platform).toBe("woocommerce-api");
    expect(store).toMatchObject({
      roaster: "Cofi Jaus",
      baseUrl: "https://cofijaus.com.ar",
      refreshMinutes: 60,
      source: "https://cofijaus.com.ar/wp-json/wc/store/v1/products?per_page=100",
      excludeCategories: expect.arrayContaining(["Té", "Cursos", "Pasteleria", "Box"]),
    });
  });

  it("configures ruffocoffee as woocommerce-api scoped to the coffee category", () => {
    const store = getStore("ruffocoffee");
    expect(store.platform).toBe("woocommerce-api");
    expect(store).toMatchObject({
      roaster: "Ruffo Coffee",
      baseUrl: "https://ruffocoffee.com",
      refreshMinutes: 60,
      source: "https://ruffocoffee.com/wp-json/wc/store/v1/products?per_page=100&category=566",
      shippingPolicy: "Envío gratis desde $150.000",
      installmentsPolicy: "3 cuotas sin interés",
    });
    // The shared "Café de Especialidad" category also lists an oat milk.
    const ruffo = store as WooApiStore;
    expect(ruffo.excludeSlugs?.some((pattern) => pattern.test("leche-vegetal-de-avena-barista-naveia"))).toBe(
      true,
    );
    expect(
      ruffo.excludeSlugs?.some((pattern) =>
        pattern.test("cafe-colombia-tres-dragones-tostador-ruffo-coffee"),
      ),
    ).toBe(false);
  });

  it("configures brunobrown as tiendanube over the paginated catalog", () => {
    const store = getStore("brunobrown");
    expect(store).toMatchObject({
      platform: "tiendanube",
      roaster: "Bruno Brown Café",
      baseUrl: "https://www.brunobrowncafebsas.com.ar",
      source: "https://www.brunobrowncafebsas.com.ar/productos/",
      pagination: { kind: "query", param: "page" },
      refreshMinutes: 60,
      shippingPolicy: "Envío gratis desde $99.999",
    });
    expect(store.installmentsPolicy).toBeUndefined();
    // The shop publishes combos whose stated weight is neither the bag size nor
    // the total, so they cannot be priced per kg reliably.
    const bruno = store as TiendanubeStore;
    const excluded = [
      "combo-inicio",
      "combo-inicio-500gr-brasil-colombia",
      "combo-inicio-1kg-brasil-colombia",
    ];
    for (const slug of excluded) {
      expect(bruno.excludeSlugs?.some((pattern) => pattern.test(slug))).toBe(true);
    }
    for (const slug of ["cafe-brasil-250gr", "cafe-brasil-1kg"]) {
      expect(bruno.excludeSlugs?.some((pattern) => pattern.test(slug))).toBe(false);
    }
  });

  it("configures flatnwhite as woocommerce-api scoped to the coffee category", () => {
    const store = getStore("flatnwhite");
    expect(store.platform).toBe("woocommerce-api");
    expect(store).toMatchObject({
      roaster: "Flat & White",
      baseUrl: "https://flatnwhite.com",
      refreshMinutes: 60,
      source: "https://flatnwhite.com/wp-json/wc/store/v1/products?per_page=100&category=17",
    });
  });

  it("configures the new tiendanube stores scoped to their coffee catalog", () => {
    expect(getStore("mistizal")).toMatchObject({
      platform: "tiendanube",
      baseUrl: "https://mistizalcafe.com",
      source: "https://mistizalcafe.com/productos/",
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("caferegistrado")).toMatchObject({
      platform: "tiendanube",
      baseUrl: "https://www.caferegistrado.com",
      source: "https://www.caferegistrado.com/cafe/",
      pagination: { kind: "query", param: "page" },
    });

    const mistizal = getStore("mistizal");
    if (mistizal.platform !== "tiendanube") throw new Error("mistizal must be tiendanube");
    for (const slug of ["coleccion-clasica-qynqg", "remera-el-cafe-es-un-poema", "oatly-barista-edition-leche-de-avena"]) {
      expect(mistizal.excludeSlugs?.some((pattern) => pattern.test(slug))).toBe(true);
    }
    for (const slug of ["brasil-acaia-natural-x-1-kg-1k27u", "recarga-blend-italo-disco-x-250-gr"]) {
      expect(mistizal.excludeSlugs?.some((pattern) => pattern.test(slug))).toBe(false);
    }

    const registrado = getStore("caferegistrado");
    if (registrado.platform !== "tiendanube") throw new Error("caferegistrado must be tiendanube");
    expect(registrado.excludeSlugs?.some((pattern) => pattern.test("drip-bag-classico"))).toBe(true);
    expect(registrado.excludeSlugs?.some((pattern) => pattern.test("cafe-samba-brasil-250gr"))).toBe(false);
  });

  it("configures perseverancia with the word-based grammage alias", () => {
    const store = getStore("perseverancia");
    expect(store.platform).toBe("woocommerce-api");
    expect(store).toMatchObject({
      baseUrl: "https://perseveranciatostadores.com.ar",
      source:
        "https://perseveranciatostadores.com.ar/wp-json/wc/store/v1/products?per_page=100&category=79",
    });
    if (store.platform !== "woocommerce-api") throw new Error("perseverancia must be woocommerce-api");
    expect(store.nameGrams).toHaveLength(1);
    const alias = store.nameGrams?.[0];
    expect(alias?.pattern.test("Café Kenia x Cuarto")).toBe(true);
    expect(alias?.pattern.test("Café Kenia x Kilo")).toBe(false);
    expect(alias?.grams).toBe(250);
  });

  it("drops the equipment, courses and merch some catalogs mix into the coffee listing", () => {
    // Every one of these slugs is live in the store's /productos/ listing; the
    // paired coffee slug must survive so the rule cannot swallow a real coffee.
    const cases: [StoreId, string[], string[]][] = [
      ["bunatostadores", ["tamper-click-59gfo", "dripper-v60-switch-tj4ss", "pava-bunita-w214w", "server-02-iccmk", "balanza-barista-26myo", "remera-buna-ld2te", "molino-manual-a9dhx", "pitcher-motta-negra", "cafetera-moka-italiana-on1pd", "wdt-distribuidor-de-cafe-clj7c", "combo-v60-flores-3411t", "combo-cafe-en-casa-s5qih"], ["honduras-500-gr-1vxgv", "shonora-1-kg-1y64j"]],
      ["fuegotostadores", ["curso-de-barista-integral-febrero-7f3s9", "taller-v60-febrero-8bg47", "suscripcion-clasica-1kg", "filtros-chemex-x-50-uni-12wgk", "oatly-barista-edition-leche-de-avena-1-l", "gift-card-fuego-tostadores-de-cafe-5jwyi", "urnex-grindz-x-430-g", "cafetera-ceramica-simil-kalita-blanca"], ["brasil-1-kg", "cafe-blend-paraiso-250g-i0o21"]],
      ["indigoroasters", ["curso-barista-inicial", "vaso-termico-indigo-480-1u3q8"], ["santander-colombia-1kg"]],
      ["momotostadores", ["balanza-psyche-dnrw9", "dripper-v60-de-vidrio-1qkwi", "molinillo-de-cafe-gm1-1ldd6", "cafetera-italiana-moka-2-3uecw", "jarra-de-vidrio-de-450-ml-13upx"], ["gran-rift-x-1kg-17xcn"]],
      ["kapselmaker", ["licor-de-dulce-de-leche"], ["jaguar-en-grano"]],
      // "Brazil Moka" is a coffee variety; only the brewer is gear.
      ["johnandjoe", ["cafetera-moka-venezia-3-pocillos", "cafetera-moka-venezia-9-pocillos-5ur3b"], ["brazil-moka-en-pack", "brazil-moka-en-pack-lienzo"]],
    ];

    for (const [id, excluded, kept] of cases) {
      const store = getStore(id) as TiendanubeStore;
      const drops = (slug: string) =>
        (store.excludeSlugs ?? []).some((pattern) => pattern.test(slug));
      for (const slug of excluded) expect(drops(slug), `${id} must drop ${slug}`).toBe(true);
      for (const slug of kept) expect(drops(slug), `${id} must keep ${slug}`).toBe(false);
    }
  });

  it("configures the stores that sell outside a standard platform", () => {
    expect(getStore("mieltostadores")).toMatchObject({
      platform: "html-cards",
      roaster: "Miel Tostadores",
      source: "https://mieltostadores.com/tienda/cafes",
    });
  });

  it("configures elclubdelcafe as a ProductGroup JSON-LD store", () => {
    const store = getStore("elclubdelcafe");
    expect(store).toMatchObject({
      platform: "product-group-jsonld",
      roaster: "El Club del Café",
      baseUrl: "https://elclubdelcafe.com.ar",
      source: "https://elclubdelcafe.com.ar/cafe/",
      productPath: "/productos/",
      refreshMinutes: 60,
    });
    if (store.platform !== "product-group-jsonld") {
      throw new Error("elclubdelcafe must be product-group-jsonld");
    }
    expect(store.excludeSlugs?.some((pattern) => pattern.test("combo-premium"))).toBe(true);
    expect(store.excludeSlugs?.some((pattern) => pattern.test("cafe-brasil-honey"))).toBe(false);
  });

  it("configures manifiesto over the coffee origin category", () => {
    const store = getStore("manifiesto");
    expect(store).toMatchObject({
      platform: "woocommerce-api",
      roaster: "Manifiesto",
      baseUrl: "https://manifiestocafe.com.ar",
      source:
        "https://manifiestocafe.com.ar/wp-json/wc/store/v1/products?per_page=100&category=38",
      shippingPolicy: "Envío gratis desde $110.000",
      freeShippingFrom: 110000,
      refreshMinutes: 60,
    });
    if (store.platform !== "woocommerce-api") throw new Error("manifiesto must be woocommerce-api");
    expect(store.excludeSlugs?.some((pattern) => pattern.test("mfstoboxnavidad"))).toBe(true);
    expect(store.excludeSlugs?.some((pattern) => pattern.test("magdalena-colombia"))).toBe(false);
  });

  it("configures the tiendanube stores with their pagination styles", () => {
    expect(getStore("indigoroasters")).toMatchObject({
      platform: "tiendanube",
      roaster: "Indigo Coffee Roasters",
      refreshMinutes: 60,
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("bunatostadores")).toMatchObject({
      platform: "tiendanube",
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("fuegotostadores")).toMatchObject({
      platform: "tiendanube",
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("momotostadores")).toMatchObject({
      platform: "tiendanube",
      roaster: "Momo Tostadores",
      pagination: { kind: "path" },
    });
    expect(getStore("modobarista")).toMatchObject({
      platform: "tiendanube",
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("kapselmaker")).toMatchObject({
      platform: "tiendanube",
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("johnandjoe")).toMatchObject({
      platform: "tiendanube",
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("chiquitito")).toMatchObject({
      platform: "tiendanube",
      pagination: { kind: "query", param: "page" },
    });
    expect(getStore("republicadelcafe")).toMatchObject({
      platform: "tiendanube",
      roaster: "República del Café",
      source: "https://www.republicadelcafe.com.ar/cafe-tostado-natural/",
      pagination: { kind: "query", param: "page" },
      refreshMinutes: 60,
    });
    expect(getStore("puertoblest")).toMatchObject({
      platform: "tiendanube",
      roaster: "Puerto Blest",
      baseUrl: "https://www.cafepuertoblest.com",
      source: "https://www.cafepuertoblest.com/productos/",
      pagination: { kind: "query", param: "page" },
      refreshMinutes: 60,
    });
  });

  it("scopes puertoblest to the coffees of the shared catalog", () => {
    // /productos/ is the only catalog (no coffee-only category): Blest Club
    // subscriptions, the gift card and the courses sit next to the coffees.
    const pb = getStore("puertoblest") as TiendanubeStore;
    const excluded = [
      "suscripcion-blest-club-seleccion-origen-750-gr",
      "suscripcion-blest-club-seleccion-origen-500gr",
      "giftcard-cafe-especial",
      "perfeccionamiento-gastronomico-cafe-filtrado",
      "brewing-filtrados-nivel-intermedio-certificacion-oficial-sca-vhifw",
      "barista-skills-nivel-intermedio-certificacion-oficial-sca",
    ];
    for (const slug of excluded) {
      expect(pb.excludeSlugs?.some((pattern) => pattern.test(slug))).toBe(true);
    }
    for (const slug of ["kenia-sl28-lavado", "altura-1-house-blend", "cafe-bouquet"]) {
      expect(pb.excludeSlugs?.some((pattern) => pattern.test(slug))).toBe(false);
    }
  });

  it("scopes modobarista to the specialty category and kapselmaker to the full listing", () => {
    expect(getStore("modobarista")).toMatchObject({
      platform: "tiendanube",
      roaster: "Modo Barista",
      baseUrl: "https://www.modobarista.com",
      source: "https://www.modobarista.com/cafe-especialidad/",
      refreshMinutes: 60,
    });
    expect(getStore("kapselmaker")).toMatchObject({
      platform: "tiendanube",
      roaster: "Kapselmaker",
      baseUrl: "https://kapselmaker.com",
      source: "https://kapselmaker.com/productos/",
      refreshMinutes: 60,
    });
    const modo = getStore("modobarista") as TiendanubeStore;
    expect(modo.gramsFromSku).toBeInstanceOf(RegExp);
    expect("gramsFromSku" in getStore("kapselmaker")).toBe(false);
  });

  it("scopes johnandjoe to the full listing and trusts the LD weights", () => {
    expect(getStore("johnandjoe")).toMatchObject({
      platform: "tiendanube",
      roaster: "John & Joe",
      baseUrl: "https://johnandjoe.com.ar",
      source: "https://johnandjoe.com.ar/productos/",
      refreshMinutes: 60,
    });
    expect("gramsFromSku" in getStore("johnandjoe")).toBe(false);
  });

  it("points tiendanube sources at the real listing paths", () => {
    expect(getStore("indigoroasters")).toMatchObject({
      source: "https://indigoroasters.com/productos/",
    });
    expect(getStore("momotostadores")).toMatchObject({
      source: "https://www.momotostadores.com/productos/",
    });
    expect(getStore("bunatostadores")).toMatchObject({
      source: "https://bunatostadores.com.ar/productos/",
    });
    expect(getStore("fuegotostadores")).toMatchObject({
      source: "https://fuegotostadores.com/productos/",
    });
    expect(getStore("johnandjoe")).toMatchObject({
      source: "https://johnandjoe.com.ar/productos/",
    });
    expect(getStore("chiquitito")).toMatchObject({
      // Coffee category listing: skips the gorra and suscripciones listings.
      source: "https://chiquitito.cafe/especialidad/",
    });
  });

  it("configures the mercadolibre storefront stores", () => {
    expect(getStore("indiosverdes")).toMatchObject({
      platform: "mercadolibre",
      roaster: "Café Indios Verdes",
      baseUrl: "https://listado.mercadolibre.com.ar/tienda/cafe-indios-verdes/",
      source: "https://listado.mercadolibre.com.ar/tienda/cafe-indios-verdes/",
      refreshMinutes: 360,
      requestDelayMs: 3000,
    });
    expect(getStore("drupa")).toMatchObject({
      platform: "mercadolibre",
      roaster: "Drupa",
      source: "https://www.mercadolibre.com.ar/pagina/tiendafundador",
      refreshMinutes: 360,
      requestDelayMs: 3000,
    });
  });

  it("throws for unknown store ids", () => {
    expect(() => getStore("nope" as StoreId)).toThrow();
  });

  it("publishes the research-verified per-store shipping policies", () => {
    expect(getStore("indigoroasters")).toMatchObject({
      shippingPolicy: "Envíos gratis en 48 hs",
    });
    expect(getStore("momotostadores")).toMatchObject({
      shippingPolicy: "Envío gratis desde $77.000",
      installmentsPolicy: "3 cuotas sin interés",
    });
    expect(getStore("johnandjoe")).toMatchObject({
      shippingPolicy: "Envío gratis en CABA desde $105.000 · GBA desde $135.000",
    });
    expect(getStore("modobarista")).toMatchObject({
      shippingPolicy: "Envío gratis desde $150.000",
    });
    expect(getStore("flatnwhite")).toMatchObject({
      shippingPolicy: "Envío gratis desde $90.000",
    });
    expect(getStore("cafedelirante")).toMatchObject({
      shippingPolicy: "Envío gratis desde $80.000",
    });
    expect(getStore("cofijaus")).toMatchObject({
      shippingPolicy: "Envío gratis desde $100.000",
    });
    expect(getStore("fuegotostadores")).toMatchObject({
      shippingPolicy: "Envío gratis desde $82.000",
    });
    expect(getStore("puertoblest")).toMatchObject({
      shippingPolicy: "Envío gratis desde $65.000",
    });
    expect(getStore("elclubdelcafe")).toMatchObject({
      shippingPolicy: "Envío gratis desde $60.000",
    });
    // Regional tiers stay as policy copy, never as one national threshold.
    expect(getStore("mistizal")).toMatchObject({
      shippingPolicy: "Envío gratis desde $70.000 en CABA y GBA",
    });
    expect(getStore("kapselmaker")).toMatchObject({
      shippingPolicy:
        "Envío gratis en CABA desde $60.000 · AMBA desde $70.000 · interior desde $90.000",
      installmentsPolicy: "3 cuotas sin interés desde $160.000",
    });
    expect(getStore("caferegistrado")).toMatchObject({
      shippingPolicy: "Envíos gratis en CABA desde $50.000",
    });
    expect(getStore("mieltostadores")).toMatchObject({
      shippingPolicy: "Envío gratis a todo el país desde 2 kg · en CABA desde $15.000",
    });
    expect(getStore("bunatostadores")).toMatchObject({
      installmentsPolicy: "3 cuotas sin interés desde $130.000",
    });
  });

  it("exposes a numeric free-shipping threshold only where one number covers the country", () => {
    expect(getStore("ruffocoffee").freeShippingFrom).toBe(150000);
    expect(getStore("flatnwhite").freeShippingFrom).toBe(90000);
    expect(getStore("momotostadores").freeShippingFrom).toBe(77000);
    expect(getStore("modobarista").freeShippingFrom).toBe(150000);
    expect(getStore("brunobrown").freeShippingFrom).toBe(99999);
    expect(getStore("manifiesto").freeShippingFrom).toBe(110000);
    expect(getStore("cafedelirante").freeShippingFrom).toBe(80000);
    expect(getStore("cofijaus").freeShippingFrom).toBe(100000);
    expect(getStore("fuegotostadores").freeShippingFrom).toBe(82000);
    expect(getStore("puertoblest").freeShippingFrom).toBe(65000);
    expect(getStore("elclubdelcafe").freeShippingFrom).toBe(60000);
    // Regional tiers (CABA/GBA vs interior) cannot collapse into one gap.
    expect(getStore("johnandjoe").freeShippingFrom).toBeUndefined();
    expect(getStore("mistizal").freeShippingFrom).toBeUndefined();
    expect(getStore("kapselmaker").freeShippingFrom).toBeUndefined();
    expect(getStore("caferegistrado").freeShippingFrom).toBeUndefined();
    // Weight-based national shipping has no ARS threshold.
    expect(getStore("mieltostadores").freeShippingFrom).toBeUndefined();
    // "Envíos gratis en 48 hs" is a timing promise, not a spend threshold.
    expect(getStore("indigoroasters").freeShippingFrom).toBeUndefined();
  });

  it("leaves stores without a published policy unconfigured", () => {
    const bare: StoreId[] = [
      "chiquitito",
      "indiosverdes",
      "drupa",
      "perseverancia",
      "republicadelcafe",
    ];
    for (const id of bare) {
      const store = getStore(id);
      expect(store.shippingPolicy).toBeUndefined();
      expect(store.freeShippingFrom).toBeUndefined();
      expect(store.installmentsPolicy).toBeUndefined();
    }
    expect(getStore("bunatostadores").shippingPolicy).toBeUndefined();
    expect(getStore("bunatostadores").freeShippingFrom).toBeUndefined();
    expect(getStore("indigoroasters").installmentsPolicy).toBeUndefined();
    expect(getStore("flatnwhite").installmentsPolicy).toBeUndefined();
    expect(getStore("modobarista").installmentsPolicy).toBeUndefined();
    expect(getStore("johnandjoe").installmentsPolicy).toBeUndefined();
  });
});
