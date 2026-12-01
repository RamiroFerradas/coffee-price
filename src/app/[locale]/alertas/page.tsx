import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertForm } from "@/components/alert-form";
import { TrustPage } from "@/components/trust-page";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import type { Dictionary } from "@/i18n/dictionaries/types";
import { STORES } from "@/scrapers/stores";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { alerts } = getDictionary(locale);
  return { title: alerts.metaTitle, description: alerts.metaDescription };
}

const STATE_KEYS = ["confirmado", "baja", "invalido", "error"] as const;

/**
 * Reads the `?estado=` the confirm/unsubscribe routes redirect with. It sits in
 * its own Suspense boundary because `searchParams` is runtime data and would
 * otherwise block prerendering of the page (Cache Components).
 */
async function AlertState({
  searchParams,
  t,
}: {
  searchParams: Promise<{ estado?: string | string[] }>;
  t: Dictionary["alerts"];
}) {
  const { estado } = await searchParams;
  if (typeof estado !== "string") return null;
  if (!STATE_KEYS.includes(estado as (typeof STATE_KEYS)[number])) return null;

  return (
    <p
      role="status"
      className="mb-6 rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm text-foreground"
    >
      {t.states[estado as (typeof STATE_KEYS)[number]]}
    </p>
  );
}

export default async function AlertsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ estado?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = getDictionary(locale);
  const t = dict.alerts;
  const roasters = STORES.map((store) => ({
    id: store.id,
    name: store.roaster,
  })).sort((a, b) => a.name.localeCompare(b.name, locale));

  return (
    <TrustPage
      locale={locale}
      content={{
        metaTitle: t.metaTitle,
        metaDescription: t.metaDescription,
        title: t.title,
        intro: t.intro,
        sections: [],
      }}
    >
      <Suspense fallback={null}>
        <AlertState searchParams={searchParams} t={t} />
      </Suspense>
      <div className="max-w-md">
        <AlertForm
          locale={locale}
          roasters={roasters.map(({ id, name }) => [id, name])}
          form={t.form}
          note={t.note}
        />
      </div>
    </TrustPage>
  );
}
