import type { CategoryFilter, SortKey } from "@/lib/filter-catalog";

export interface TrustSection {
  heading: string;
  paragraphs: string[];
}

export interface TrustPageContent {
  metaTitle: string;
  metaDescription: string;
  title: string;
  intro: string;
  sections: TrustSection[];
}

export interface Dictionary {
  meta: {
    title: string;
    description: string;
    keywords: string[];
    jsonLd: {
      name: string;
      description: string;
      inLanguage: string;
    };
  };
  ticker: {
    roasters: (count: number) => string;
    dailyPrices: string;
    comparablePerKg: string;
    specialtyBlendsGear: string;
  };
  hero: {
    eyebrow: string;
    description: (count: number) => string;
  };
  emptyCatalog: {
    title: string;
    body: string;
  };
  footer: {
    description: string;
    disclaimer: string;
    links: {
      about: string;
      alerts: string;
      contact: string;
      privacy: string;
      terms: string;
    };
  };
  localeSwitch: {
    label: string;
    es: string;
    en: string;
  };
  market: {
    aria: string;
    label: string;
    perKg: (value: string) => string;
    arsPerKg: (value: string) => string;
    mepRate: (rate: string) => string;
    sinceYesterday: (change: string) => string;
    note: string;
  };
  alerts: {
    metaTitle: string;    metaDescription: string;
    title: string;
    intro: string;
    form: {
      email: string;
      emailPlaceholder: string;
      roaster: string;
      anyRoaster: string;
      target: string;
      targetHint: string;
      submit: string;
      sending: string;
      success: string;
      error: string;
      invalidEmail: string;
      invalidTarget: string;
      notConfigured: string;
    };
    states: {
      confirmado: string;
      baja: string;
      invalido: string;
      error: string;
    };
    note: string;
    unsubscribeLabel: string;
    confirmSubject: string;
    confirmBody: (url: string, target: number) => string;
    notifySubject: (product: string) => string;
    notifyBody: (product: string, perKg: string, url: string) => string;
  };
  trust: {
    about: TrustPageContent;
    contact: TrustPageContent;
    privacy: TrustPageContent;
    terms: TrustPageContent;
  };
  catalog: {
    sectionAria: string;
    searchPlaceholder: string;
    searchAria: string;
    filters: string;
    productOne: string;
    productMany: string;
    sortLabel: string;
    sort: Record<SortKey, string>;
    categoryLabel: string;
    category: Record<CategoryFilter, string>;
    originLabel: string;
    allCountries: string;
    noWeight: string;
    moreThanOneKg: string;
    moreMeasures: string;
    fewerMeasures: string;
    emptyResults: string;
    clearFilters: string;
    loadMore: (count: number) => string;
  };
  productCard: {
    category: Record<string, string>;
    grind: Record<string, string>;
    freeShipping: string;
    freeShippingFrom: (amount: string) => string;
    viewOnStore: string;
    perKgRef: string;
  };
  updatedBadge: {
    justUpdated: string;
    updated: (relative: string) => string;
  };
}
