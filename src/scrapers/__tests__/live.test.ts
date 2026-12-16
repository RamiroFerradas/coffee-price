import { describe, expect, it } from "vitest";
import { writeArtifact } from "@/lib/artifact";
import type { StoreId } from "@/lib/types";
import { scrapeStore } from "../index";

const live = process.env.LIVE === "1";

const STORE_IDS: StoreId[] = [
  "cafedelirante",
  "flatnwhite",
  "indigoroasters",
  "momotostadores",
  "bunatostadores",
  "fuegotostadores",
  "modobarista",
  "kapselmaker",
  "johnandjoe",
  "indiosverdes",
  "drupa",
  "republicadelcafe",
  "cofijaus",
  "chiquitito",
  "puertoblest",
  "ruffocoffee",
  "brunobrown",
  "mistizal",
  "caferegistrado",
  "perseverancia",
  "mieltostadores",
  "manifiesto",
  "elclubdelcafe",
];

const MIN_ROWS: Partial<Record<StoreId, number>> = {
  republicadelcafe: 4,
  cofijaus: 20,
  johnandjoe: 40,
  kapselmaker: 100,
  // indiosverdes: the listado root is IP-walled (gz/account-verification) for
  // datacenter clients, so only the www store page fallback is reachable from
  // here (21 coffees in the recommended tab). Prod may collect more if the
  // root is not walled from Vercel.
  indiosverdes: 15,
  drupa: 15,
  puertoblest: 15,
  // 6 coffees x 3 real bag sizes (the shop's "1 kg" term has no variation).
  ruffocoffee: 15,
  // 57 catalog products minus the 3 combos with unreliable grammage.
  brunobrown: 45,
  // 37 LD products across 4 pages minus the subscriptions, milks and t-shirt.
  mistizal: 28,
  // 38 first-page-discounted products minus the 12 drip bags.
  caferegistrado: 20,
  // 5 quarter-kilo coffees and their 1 kg counterparts.
  perseverancia: 10,
  // 6 coffees plus 2 degustación boxes that are excluded.
  mieltostadores: 6,
  flatnwhite: 5,
  // 13 coffees x (250 g, 1 kg) from the Presentación attribute; box excluded.
  manifiesto: 26,
  // 8 single-origin coffees x 3 bag sizes (250 g, 500 g, 1 kg), combos excluded.
  elclubdelcafe: 20,
};

describe.skipIf(!live)("live scrapers", () => {
  for (const id of STORE_IDS) {
    const minRows = MIN_ROWS[id] ?? 10;

    it(
      `scrapes ${id}`,
      async () => {
        const rows = await scrapeStore(id);

        expect(rows.length).toBeGreaterThanOrEqual(minRows);
        expect(rows.every((row) => row.store === id)).toBe(true);
        expect(rows.every((row) => row.price > 0)).toBe(true);
        expect(rows.every((row) => row.external_id.length > 0)).toBe(true);
        expect(new Set(rows.map((row) => row.external_id)).size).toBe(rows.length);

        const withGrams = rows.filter((row) => row.grams != null).length;
        if (id === "kapselmaker") {
          expect(withGrams).toBeGreaterThan(0);
        } else if (id === "drupa") {
          expect(withGrams / rows.length).toBeGreaterThanOrEqual(0.5);
        } else {
          expect(withGrams / rows.length).toBeGreaterThanOrEqual(0.7);
        }
        expect(rows.every((row) => typeof row.url === "string" && row.url.length > 0)).toBe(true);

        const summary =
          `[live] ${id}: ${rows.length} rows, grams ${withGrams}/${rows.length} ` +
          `(${((withGrams / rows.length) * 100).toFixed(0)}%), ` +
          `price ${Math.min(...rows.map((r) => r.price))}-${Math.max(...rows.map((r) => r.price))} ARS`;
        console.log(summary);
        writeArtifact(
          new URL("../../../.vitest/live-summary.txt", import.meta.url),
          `${summary}\n`,
          { append: true },
        );
      },
      300_000,
    );
  }
});
