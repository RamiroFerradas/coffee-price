import { dueStores } from "@/lib/refresh";
import {
  getLastSynced,
  saveStoreShipping,
  syncStore,
  type SupabaseLike,
} from "@/lib/persistence";
import type { StoreId, StoreShipping } from "@/lib/types";
import { enrich } from "@/scrapers/enrich";
import { scrapeStore } from "@/scrapers/index";
import { detectStoreShipping } from "@/scrapers/shipping-info";
import { STORES, getStore, type StoreConfig } from "@/scrapers/stores";

export interface ScrapeReport {
  store: StoreId;
  ok: boolean;
  count?: number;
  skipped?: boolean;
  durationMs?: number;
  error?: string;
}

export interface RunScrapeOptions {
  stores?: StoreId[];
  now?: Date;
  db: SupabaseLike;
  scrape?: typeof scrapeStore;
  detectShipping?: (
    store: StoreConfig,
    productUrl: string | null,
  ) => Promise<StoreShipping | null>;
  onSynced?: () => void;
}

export interface ScrapeRunResult {
  reports: ScrapeReport[];
  totalProducts: number;
  syncRan: boolean;
}

const BUDGET_MS = 250_000;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runScrape(opts: RunScrapeOptions): Promise<ScrapeRunResult> {
  const now = opts.now ?? new Date();
  const scrape = opts.scrape ?? scrapeStore;
  const startedAt = Date.now();

  let targets: { store: StoreId; due: boolean }[];
  if (opts.stores !== undefined) {
    targets = opts.stores.map((store) => ({ store, due: true }));
  } else {
    const lastSynced = await getLastSynced(opts.db);
    const dueIds = new Set(dueStores(now, lastSynced).map((store) => store.id));
    targets = STORES.map((store) => ({ store: store.id, due: dueIds.has(store.id) }));
    // The time budget is spent in list order, so a store appended at the end
    // (e.g. a newly added roaster) would stay budget-skipped forever. Never
    // synced stores must sync at least once, so they go first.
    targets.sort(
      (a, b) => Number(!lastSynced[a.store]) - Number(!lastSynced[b.store]),
    );
  }

  const reports: ScrapeReport[] = [];
  let totalProducts = 0;
  let syncedStores = 0;

  for (const target of targets) {
    if (!target.due) {
      reports.push({ store: target.store, ok: false, skipped: true });
      continue;
    }
    if (Date.now() - startedAt > BUDGET_MS) {
      reports.push({
        store: target.store,
        ok: false,
        skipped: true,
        error: "budget-exceeded",
      });
      continue;
    }

    const storeStartedAt = Date.now();
    try {
      const raw = await scrape(target.store);
      const enriched = raw.map(enrich);
      const { inserted } = await syncStore(target.store, enriched, now, opts.db);
      totalProducts += inserted;
      syncedStores += 1;

      // Shipping metadata is an enrichment, never a reason to fail the sync:
      // a failed detection (or missing table) keeps the static store fallback.
      try {
        const shipping = await (opts.detectShipping ?? detectStoreShipping)(
          getStore(target.store),
          raw[0]?.url ?? null,
        );
        if (shipping) {
          await saveStoreShipping(target.store, shipping, now, opts.db);
        }
      } catch {
        // Keep the previously extracted row or the static config fallback.
      }

      reports.push({
        store: target.store,
        ok: true,
        count: inserted,
        durationMs: Date.now() - storeStartedAt,
      });
    } catch (error) {
      reports.push({
        store: target.store,
        ok: false,
        error: errorMessage(error),
        durationMs: Date.now() - storeStartedAt,
      });
    }
  }

  const syncRan = syncedStores > 0;
  if (syncRan) opts.onSynced?.();

  return { reports, totalProducts, syncRan };
}
