import type { CoffeeMarket } from "@/lib/market";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

const STAMPS: Record<Locale, Intl.DateTimeFormat> = {
  es: new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }),
  en: new Intl.DateTimeFormat("en-US", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }),
};

export function MarketPanel({
  market,
  locale,
}: {
  market: CoffeeMarket;
  locale: Locale;
}) {
  const t = getDictionary(locale).market;
  const change = market.changePct;
  const changeLabel =
    change === null
      ? null
      : `${change > 0 ? "+" : ""}${change.toFixed(2).replace(".", locale === "es" ? "," : ".")}%`;
  const value = market.usdPerKg.toFixed(2).replace(".", locale === "es" ? "," : ".");

  return (
    <section
      aria-label={t.aria}
      className="mb-8 flex flex-col gap-2 rounded-3xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{t.label}</span>
        <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
          {t.perKg(value)}
        </span>
        {changeLabel !== null && (
          <span
            className={`font-mono text-xs tabular-nums ${
              change !== null && change < 0 ? "text-muted" : "text-accent"
            }`}
          >
            {t.sinceYesterday(changeLabel)}
          </span>
        )}
      </div>
      <p className="max-w-sm text-xs leading-relaxed text-muted">
        {t.note} · {market.source} · {STAMPS[locale].format(new Date(market.asOf))}
      </p>
    </section>
  );
}
