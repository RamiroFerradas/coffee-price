"use client";

import { useState } from "react";
import { formatGrams } from "@/lib/format";
import {
  NO_GRAMS,
  OVER_1_KG,
  type CatalogFilters,
  type CategoryFilter,
  type GramFacetOptions,
  type SortKey,
} from "@/lib/filter-catalog";
import type { Dictionary } from "@/i18n/dictionaries/types";
import type { StoreId } from "@/lib/types";
import { CATEGORY_KEYS, SELECT_CLASS, SORT_KEYS, chipClass } from "./catalog.constants";

interface CatalogFiltersPanelProps {
  filters: CatalogFilters;
  roasterChips: [StoreId, string][];
  gramFacet: GramFacetOptions;
  originOptions: string[];
  open: boolean;
  onToggleRoaster: (store: StoreId) => void;
  onToggleGram: (grams: number) => void;
  onApply: (next: CatalogFilters) => void;
  t: Dictionary["catalog"];
}

export function CatalogFiltersPanel({
  filters,
  roasterChips,
  gramFacet,
  originOptions,
  open,
  onToggleRoaster,
  onToggleGram,
  onApply,
  t,
}: CatalogFiltersPanelProps) {
  // The expander starts open when an exact kilo weight is already selected, so
  // a shared link never hides the active chip.
  const [moreOpen, setMoreOpen] = useState(() =>
    filters.grams.some((grams) => grams > 1000),
  );

  const selectedExactKg = filters.grams.some((grams) => grams > 1000);

  return (
    <div className={`${open ? "flex" : "hidden"} md:flex flex-col gap-3 pt-3`}>
      <div className="flex flex-wrap gap-1.5">
        {roasterChips.map(([store, roaster]) => (
          <button
            key={store}
            type="button"
            onClick={() => onToggleRoaster(store)}
            aria-pressed={filters.roasters.includes(store)}
            className={chipClass(filters.roasters.includes(store))}
          >
            {roaster}
          </button>
        ))}
      </div>

      <div className="-mx-4 flex flex-wrap gap-1.5 px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
        {gramFacet.values.map((grams) => (
          <button
            key={grams}
            type="button"
            onClick={() => onToggleGram(grams)}
            aria-pressed={filters.grams.includes(grams)}
            className={`${chipClass(filters.grams.includes(grams))} font-mono tabular-nums`}
          >
            {grams === OVER_1_KG ? t.moreThanOneKg : formatGrams(grams)}
          </button>
        ))}
        {gramFacet.hasNull && (
          <button
            type="button"
            onClick={() => onToggleGram(NO_GRAMS)}
            aria-pressed={filters.grams.includes(NO_GRAMS)}
            className={chipClass(filters.grams.includes(NO_GRAMS))}
          >
            {t.noWeight}
          </button>
        )}

        {gramFacet.exactKg.length > 0 && (
          <button
            type="button"
            onClick={() => setMoreOpen((value) => !value)}
            aria-expanded={moreOpen}
            className="rounded-full border border-dashed border-line px-3 py-1 text-xs font-semibold text-muted underline-offset-4 transition-colors hover:border-accent hover:text-accent"
          >
            {moreOpen ? t.fewerMeasures : t.moreMeasures}
            {!moreOpen && selectedExactKg ? " •" : ""}
          </button>
        )}
      </div>

      {moreOpen && gramFacet.exactKg.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {gramFacet.exactKg.map((grams) => (
            <button
              key={grams}
              type="button"
              onClick={() => onToggleGram(grams)}
              aria-pressed={filters.grams.includes(grams)}
              className={`${chipClass(filters.grams.includes(grams))} font-mono tabular-nums`}
            >
              {formatGrams(grams)}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t.categoryLabel}
          value={filters.category}
          onChange={(event) =>
            onApply({ ...filters, category: event.target.value as CategoryFilter })
          }
          className={SELECT_CLASS}
        >
          {CATEGORY_KEYS.map((value) => (
            <option key={value} value={value}>
              {t.category[value]}
            </option>
          ))}
        </select>

        <select
          aria-label={t.originLabel}
          value={filters.origin}
          onChange={(event) => onApply({ ...filters, origin: event.target.value })}
          className={SELECT_CLASS}
        >
          <option value="all">{t.allCountries}</option>
          {originOptions.map((origin) => (
            <option key={origin} value={origin}>
              {origin}
            </option>
          ))}
        </select>

        <select
          aria-label={t.sortLabel}
          value={filters.sort}
          onChange={(event) => onApply({ ...filters, sort: event.target.value as SortKey })}
          className={SELECT_CLASS}
        >
          {SORT_KEYS.map((value) => (
            <option key={value} value={value}>
              {t.sort[value]}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
