import { cacheLife } from "next/cache";

export interface CoffeeMarket {
  /** USD per kilogram of green Arabica, converted from US cents per pound. */
  usdPerKg: number;
  /** ARS per kilogram at the MEP rate; null when the FX quote is unavailable. */
  arsPerKg: number | null;
  /** MEP sell rate in ARS per USD; null when the FX quote is unavailable. */
  mepRate: number | null;
  /** Capture time of the MEP quote (ISO), when the API reports it. */
  mepAsOf: string | null;
  /** Percent change against the previous close; null when Yahoo omits it. */
  changePct: number | null;
  /** Capture time of the quote (ISO). */
  asOf: string;
  source: string;
}

export const MARKET_SOURCE = "ICE Arabica C (KC), Yahoo Finance";
export const MEP_SOURCE = "Dólar MEP (Bolsa), dolarapi.com";
const MEP_URL = "https://dolarapi.com/v1/dolares/bolsa";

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

export function usdPerKgToArs(usdPerKg: number, mepRate: number): number | null {
  if (!Number.isFinite(usdPerKg) || usdPerKg <= 0) return null;
  if (!Number.isFinite(mepRate) || mepRate <= 0) return null;
  return Math.round(usdPerKg * mepRate);
}

export interface MepRateQuote {
  rate: number;
  asOf: string | null;
}

export function parseMepRate(body: unknown): MepRateQuote | null {
  if (typeof body !== "object" || body === null) return null;
  const { compra, venta, fechaActualizacion } = body as {
    compra?: unknown;
    venta?: unknown;
    fechaActualizacion?: unknown;
  };
  const rate =
    typeof venta === "number" && Number.isFinite(venta) && venta > 0
      ? venta
      : typeof compra === "number" && Number.isFinite(compra) && compra > 0
        ? compra
        : null;
  if (rate === null) return null;
  return {
    rate,
    asOf: typeof fechaActualizacion === "string" ? fechaActualizacion : null,
  };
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

async function getMepRate(): Promise<MepRateQuote | null> {
  try {
    const response = await fetch(MEP_URL, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; quierocafe/1.0)" },
    });
    if (!response.ok) return null;
    return parseMepRate(await response.json());
  } catch {
    return null;
  }
}

/**
 * Reference price for green Arabica. Cached for a day: a stale intraday number
 * misleads more than it helps, and the block hides itself when the quote is
 * unavailable instead of showing an empty shell. The MEP conversion is
 * optional: if the FX API fails, the USD quote still renders.
 */
export async function getCoffeeMarket(): Promise<CoffeeMarket | null> {
  "use cache";
  cacheLife("hours");

  try {
    const [response, mep] = await Promise.all([
      fetch(
        "https://query1.finance.yahoo.com/v8/finance/chart/KC=F?interval=1d&range=1d",
        { headers: { "User-Agent": "Mozilla/5.0 (compatible; quierocafe/1.0)" } },
      ),
      getMepRate(),
    ]);
    if (!response.ok) return null;

    const body = (await response.json()) as YahooChartResponse;
    const meta = body.chart?.result?.[0]?.meta;
    const cents = meta?.regularMarketPrice;
    if (typeof cents !== "number" || cents <= 0) return null;

    const usdPerKg = centsPerPoundToUsdPerKg(cents);
    if (usdPerKg === null) return null;

    const mepRate = mep?.rate ?? null;
    return {
      usdPerKg,
      arsPerKg: mepRate !== null ? usdPerKgToArs(usdPerKg, mepRate) : null,
      mepRate,
      mepAsOf: mep?.asOf ?? null,
      changePct: percentChange(cents, meta?.previousClose ?? meta?.chartPreviousClose),
      asOf: new Date((meta?.regularMarketTime ?? Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      source: MARKET_SOURCE,
    };
  } catch {
    return null;
  }
}
