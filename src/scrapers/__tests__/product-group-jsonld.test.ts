import { describe, expect, it } from "vitest";
import type { ProductGroupStore } from "../stores";
import {
  findProductGroups,
  productLinksFromListing,
  scrapeProductGroupJsonLd,
} from "../product-group-jsonld";
import { fixture, makeFetch } from "./fixture";

const config: ProductGroupStore = {
  id: "elclubdelcafe",
  platform: "product-group-jsonld",
  roaster: "El Club del Café",
  baseUrl: "https://elclubdelcafe.com.ar",
  source: "https://elclubdelcafe.com.ar/cafe/",
  productPath: "/productos/",
  refreshMinutes: 60,
  excludeSlugs: [/^combo-/],
};

const routes = {
  "https://elclubdelcafe.com.ar/cafe/": fixture("elclubdelcafe-listing.html"),
  "https://elclubdelcafe.com.ar/productos/cafe-brasil-honey/": fixture(
    "elclubdelcafe-brasil-honey.html",
  ),
  "https://elclubdelcafe.com.ar/productos/cafe-colombia-supremo/": fixture(
    "elclubdelcafe-brasil-honey.html",
  ),
};

describe("productLinksFromListing", () => {
  it("keeps same-origin product links once and normalises the trailing slash", () => {
    expect(
      productLinksFromListing(
        fixture("elclubdelcafe-listing.html"),
        "https://elclubdelcafe.com.ar",
        "/productos/",
      ),
    ).toEqual([
      "https://elclubdelcafe.com.ar/productos/cafe-brasil-honey/",
      "https://elclubdelcafe.com.ar/productos/cafe-colombia-supremo/",
      "https://elclubdelcafe.com.ar/productos/combo-premium/",
    ]);
  });

  it("ignores links from another host and links nested under a product", () => {
    const html = `
      <a href="https://otra-tienda.com/productos/ajeno/">ajeno</a>
      <a href="/productos/cafe-x/variante/">variante</a>
      <a href="/cafe/">listado</a>
    `;
    expect(productLinksFromListing(html, "https://elclubdelcafe.com.ar", "/productos/")).toEqual([]);
  });
});

describe("findProductGroups", () => {
  it("finds a ProductGroup nested in a graph and ignores plain Products", () => {
    const blocks = [
      { "@graph": [{ "@type": "OnlineStore", name: "tienda" }] },
      { "@type": "Product", name: "suelto" },
      { "@type": "ProductGroup", name: "grupo", hasVariant: [] },
    ];
    expect(findProductGroups(blocks).map((group) => group.name)).toEqual(["grupo"]);
  });
});

describe("scrapeProductGroupJsonLd", () => {
  it("emits one row per variant with its own weight, price and stock", async () => {
    const rows = await scrapeProductGroupJsonLd(config, { fetchFn: makeFetch(routes) });

    expect(rows).toHaveLength(3);
    expect(rows.map((row) => [row.external_id, row.grams, row.price, row.in_stock])).toEqual([
      ["1500963384", 250, 21900, true],
      ["1500963393", 500, 34900, true],
      ["1500963398", 1000, 59900, false],
    ]);
    expect(rows.every((row) => row.store === "elclubdelcafe")).toBe(true);
    expect(rows.every((row) => row.roaster === "El Club del Café")).toBe(true);
  });

  it("keeps the group name for every size so the card can append the weight", async () => {
    const rows = await scrapeProductGroupJsonLd(config, { fetchFn: makeFetch(routes) });
    expect(new Set(rows.map((row) => row.name))).toEqual(
      new Set(["Café de especialidad Brasil Honey – En grano o molido"]),
    );
  });

  it("drops the combos the config excludes", async () => {
    const rows = await scrapeProductGroupJsonLd(config, { fetchFn: makeFetch(routes) });
    expect(rows.some((row) => row.url.includes("/combo-"))).toBe(false);
  });

  it("survives a product page that answers 404", async () => {
    const broken = makeFetch({ "https://elclubdelcafe.com.ar/cafe/": fixture("elclubdelcafe-listing.html") });
    await expect(scrapeProductGroupJsonLd(config, { fetchFn: broken })).resolves.toEqual([]);
  });
});
