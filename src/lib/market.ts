import { cacheLife } from "next/cache";

export interface CoffeeMarket {
  /** USD per kilogram of green Arabica, converted from US cents per pound. */
  usdPerKg: number;
  /** Percent change against the previous close; null when Yahoo omits it. */
  changePct: number | null;
  /** Capture time of the quote (ISO). */
  asOf: string;
  source: string;
}

export const MARKET_SOURCE = "ICE Arabica C (KC), Yahoo Finance";

const POUNDS_PER_KILOGRAM = 2.204_622_621_848_775_8;

/** Yemen-style conversion the thread asked for: US cents/lb -> USD/kg. */
export function centsPerPoundToUsdPerKg(centsPerPound: number): number | null {
  if (!Number.isFinite(centsPerPound) || centsPerPound <= 0) return null;
  const usdPerKg = (centsPerPound / 100) * POUNDS_PER_KILOGRAM;
  return Math.round(usdPerKg * 100) / 100;
}

export function percentChange(current: number, previous: number | null | undefined): number | null {
  if (previous === null || previous === undefined) return null;
  if (!Number.isFinite(previous) || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 10_000) / 100;
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        previousClose?: number;
        chartPreviousClose?: number;
        regularMarketTime?: number;
      };
    }>;
  };
}

/**
 * Reference price for green Arabica. Cached for a day: a stale intraday number
 * misleads more than it helps, and the block hides itself when the quote is
 * unavailable instead of showing an empty shell.
 */
export async function getCoffeeMarket(): Promise<CoffeeMarket | null> {
  "use cache";
  cacheLife("hours");

  try {
    const response = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/KC=F?interval=1d&range=1d",
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; quierocafe/1.0)" } },
    );
    if (!response.ok) return null;

    const body = (await response.json()) as YahooChartResponse;
    const meta = body.chart?.result?.[0]?.meta;
    const cents = meta?.regularMarketPrice;
    if ( typeof cents !== "number" || cents <= 0) return null;

    const usdPerKg = centsPerPoundToUsdPerKg(cents);
    if (usdPerKg === null) return null;

    return {
      usdPerKg,
      changePct: percentChange(cents, meta?.previousClose ?? meta?.chartPreviousClose),
      asOf: new Date((meta?.regularMarketTime ?? Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      source: MARKET_SOURCE,
    };
  } catch {
    return null;
  }
}
