import { describe, expect, it, vi } from "vitest";
import { scrapeStore } from "../index";
import { getStore, type HtmlCardsStore, type MercadoLibreStore, type TiendanubeStore, type WooApiStore } from "../stores";
import { fixture, jsonFixture, makeFetch } from "./fixture";

const noDelay = () => Promise.resolve();

const INDIGO = getStore("indigoroasters") as TiendanubeStore;
const DELIRANTE = getStore("cafedelirante") as WooApiStore;
const MODO = getStore("modobarista") as TiendanubeStore;
const JJ = getStore("johnandjoe") as TiendanubeStore;
const DRUPA = getStore("drupa") as MercadoLibreStore;

describe("scrapeStore", () => {
  it("rejects unknown stores", async () => {
    await expect(scrapeStore("nope" as never)).rejects.toThrow("Unknown store");
  });

  it("dispatches tiendanube stores and enriches the rows", async () => {
    const fetchFn = makeFetch({
      [INDIGO.source]: fixture("indigo-listing.html"),
      [`${INDIGO.source}?page=2`]: "<html></html>",
    });
    const rows = await scrapeStore("indigoroasters", { fetchFn, delayFn: noDelay });

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      store: "indigoroasters",
      roaster: "Indigo Coffee Roasters",
      origin: "Colombia",
      category: "single-origin",
    });
    expect(rows[0].grams).toBe(1000);
  });

  it("dispatches modobarista through the tiendanube adapter and enriches the rows", async () => {
    const fetchFn = makeFetch({
      [MODO.source]: fixture("modobarista-listing.html"),
      [`${MODO.source}?page=2`]: "<html></html>",
    });
    const rows = await scrapeStore("modobarista", { fetchFn, delayFn: noDelay });

    expect(rows).toHaveLength(6);
    expect(rows.every((row) => row.store === "modobarista")).toBe(true);
    expect(rows.find((row) => row.external_id === "CATOCOCO250")).toMatchObject({
      origin: "Colombia",
      category: "single-origin",
      grams: 250,
      price: 31674,
    });
    expect(rows.find((row) => row.external_id === "CATOBLPR250")?.category).toBe("blend");
  });

  it("dispatches the new tiendanube stores and drops their non-coffee items", async () => {
    const MISTI = getStore("mistizal") as TiendanubeStore;
    const card = (name: string, url: string, price: string): string =>
      `<script type="application/ld+json">${JSON.stringify({
        "@type": "Product",
        name,
        url,
        weight: { "@type": "QuantitativeValue", unitCode: "KGM", value: "0.28" },
        offers: { "@type": "Offer", priceCurrency: "ARS", price, url },
      })}</script>`;
    const listing = [
      card(
        "Brasil - Acaia Natural x 1 kg",
        "https://mistizalcafe.com/productos/brasil-acaia-natural-x-1-kg-1k27u/",
        "68000",
      ),
      card(
        "COLECCIÓN Clásica",
        "https://mistizalcafe.com/productos/coleccion-clasica-qynqg/",
        "54500",
      ),
      card(
        "Oatly Barista Edition - Leche de Avena 1 lt, Vegana",
        "https://mistizalcafe.com/productos/oatly-barista-edition-leche-de-avena/",
        "9500",
      ),
    ].join("");
    const fetchFn = makeFetch({
      [MISTI.source]: listing,
      [`${MISTI.source}?page=2`]: "<html></html>",
    });
    const rows = await scrapeStore("mistizal", { fetchFn });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      store: "mistizal",
      roaster: "Mistizal",
      name: "Brasil - Acaia Natural x 1 kg",
      price: 68000,
      grams: 1000,
      origin: "Brasil",
    });
  });

  it("dispatches flatnwhite through the woocommerce-api adapter and enriches the rows", async () => {
    const FLAT = getStore("flatnwhite") as WooApiStore;
    const detail = FLAT.source.split("?")[0];
    const fetchFn = makeFetch({
      [FLAT.source]: jsonFixture("flatnwhite-products.json"),
      [`${detail}/228697`]: jsonFixture("flatnwhite-variation-228697.json"),
      [`${detail}/228698`]: jsonFixture("flatnwhite-variation-228698.json"),
    });
    const rows = await scrapeStore("flatnwhite", { fetchFn });

    expect(rows).toHaveLength(5);
    expect(rows.every((row) => row.store === "flatnwhite")).toBe(true);
    expect(rows.every((row) => row.price > 0)).toBe(true);
    expect(rows.every((row) => row.grams != null)).toBe(true);
    expect(rows.every((row) => !row.name.includes("flat&white Argentina"))).toBe(true);
    // Ruanda is out of stock in the fixture, so the Store API adapter drops it.
    expect(rows.some((row) => row.external_id === "cafe-especialidad-ruanda")).toBe(false);

    const etiopia = rows.find((row) => row.external_id === "cafe-especialidad-etiopia");
    expect(etiopia).toMatchObject({
      name: "Café de Especialidad Etiopía",
      origin: "Etiopía",
      category: "single-origin",
      price: 38000,
      grams: 250,
    });
    expect(rows.find((row) => row.grams === 1000)).toMatchObject({
      price: 88000,
      name: "Café de Especialidad Colombia Tolima",
    });
    // The 350 g box carries its total coffee weight in the API, not its name.
    expect(rows.find((row) => row.name.startsWith("Box 3 Cafés"))?.grams).toBe(350);
  });

  it("dispatches manifiesto through the woocommerce-api adapter with both bag sizes", async () => {
    const MANI = getStore("manifiesto") as WooApiStore;
    const detail = MANI.source.split("?")[0];
    const products = jsonFixture<
      {
        permalink: string;
        prices: unknown;
        variations?: { id: number; attributes: unknown }[];
      }[]
    >("manifiesto-products.json");
    const routes: Record<string, unknown> = { [MANI.source]: products };
    for (const product of products) {
      for (const ref of product.variations ?? []) {
        routes[`${detail}/${ref.id}`] = {
          id: ref.id,
          permalink: product.permalink,
          prices: product.prices,
          is_in_stock: true,
          attributes: ref.attributes,
        };
      }
    }
    routes[`${detail}/38214`] = jsonFixture("manifiesto-variation-38214.json");
    routes[`${detail}/38215`] = jsonFixture("manifiesto-variation-38215.json");
    const rows = await scrapeStore("manifiesto", { fetchFn: makeFetch(routes) });

    expect(rows).toHaveLength(26);
    expect(rows.every((row) => row.store === "manifiesto")).toBe(true);
    expect(rows.every((row) => row.price > 0)).toBe(true);
    expect(rows.every((row) => row.grams === 250 || row.grams === 1000)).toBe(true);
    expect(rows.some((row) => row.external_id === "mfstoboxnavidad")).toBe(false);

    const robusta = rows.filter((row) => row.name === "Robusta | VIETNAM");
    expect(robusta).toHaveLength(2);
    expect(robusta.find((row) => row.grams === 250)).toMatchObject({
      price: 34000,
      origin: "Vietnam",
    });
    expect(robusta.find((row) => row.grams === 1000)).toMatchObject({
      price: 110000,
      origin: "Vietnam",
    });
  });

  it("dispatches the html-cards store and drops its excluded packs", async () => {
    const MIEL = getStore("mieltostadores") as HtmlCardsStore;
    const fetchFn = makeFetch({
      [MIEL.source]: fixture("miel-cafes.html"),
      [`${MIEL.source}?page=2`]: fixture("miel-cafes-page2.html"),
      [`${MIEL.source}?page=3`]: fixture("miel-cafes.html"),
    });
    const rows = await scrapeStore("mieltostadores", { fetchFn });

    expect(rows).toHaveLength(6);
    expect(rows.every((row) => row.external_id.startsWith("pack-degustacion"))).toBe(false);
    expect(rows.every((row) => row.grams === 250)).toBe(true);
    expect(rows.find((row) => row.external_id === "burundi-muyinga-ngozi")).toMatchObject({
      name: "Burundi Muyinga-Ngozi",
      price: 26500,
      grams: 250,
      origin: "Burundi",
      category: "single-origin",
      image_url:
        "https://mieltostadores.com/storage/74/wYIw5HilpGxqsjXvh64AkGeiYRwTI6aods99bUEX.webp",
    });
  });

  it("dispatches johnandjoe through the tiendanube adapter and enriches the rows", async () => {
    const fetchFn = makeFetch({
      [JJ.source]: fixture("johnandjoe-listing.html"),
      [`${JJ.source}?page=2`]: fixture("johnandjoe-page2.html"),
      [`${JJ.source}?page=3`]: "<html></html>",
    });
    const rows = await scrapeStore("johnandjoe", { fetchFn, delayFn: noDelay });

    expect(rows).toHaveLength(49);
    expect(rows.every((row) => row.store === "johnandjoe")).toBe(true);
    expect(rows.find((row) => row.external_id === "COL_TOL_250")).toMatchObject({
      name: "Colombia Tolima - Doy pack 250 grs.",
      price: 26800,
      grams: 250,
      origin: "Colombia",
    });
    expect(rows.find((row) => row.external_id === "ETIO_250")?.grams).toBe(250);
    expect(rows.every((row) => row.price > 0)).toBe(true);
  });

  it("dispatches drupa through the mercadolibre adapter and enriches the rows", async () => {
    const fetchFn = makeFetch({ [DRUPA.source]: fixture("ml-drupa-pagina.html") });
    const rows = await scrapeStore("drupa", { fetchFn, delayFn: noDelay });

    expect(rows).toHaveLength(19);
    expect(rows.every((row) => row.store === "drupa")).toBe(true);
    expect(rows.every((row) => row.roaster === "Drupa")).toBe(true);
    expect(rows.some((row) => row.category === "equipment")).toBe(true);
    expect(rows.every((row) => row.price > 0)).toBe(true);
  });

  it("dispatches woocommerce-api stores and enriches the rows", async () => {
    const products = [
      {
        id: 1,
        name: "Café Colombia Grano",
        slug: "colombia-grano",
        sku: "CD-COLOMBIA",
        permalink: "https://cafedelirante.com.ar/producto/colombia-grano/",
        prices: { price: "15000" },
        attributes: [],
        variations: [],
        images: [{ src: "https://cafedelirante.com.ar/img.jpg" }],
        categories: [],
        is_in_stock: true,
      },
    ];
    const fetchFn = vi.fn(makeFetch({ [DELIRANTE.source]: products }));
    const rows = await scrapeStore("cafedelirante", { fetchFn });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      store: "cafedelirante",
      roaster: "Café Delirante",
      external_id: "CD-COLOMBIA",
      price: 15000,
      origin: "Colombia",
      variety: "Colombia",
      category: "single-origin",
      grind: "whole-bean",
    });
  });
});
