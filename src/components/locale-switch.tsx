"use client";

import { locales, type Locale } from "@/i18n/config";
import { switchLocalePath } from "@/i18n/switch-path";
import { usePathname, useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries/types";

// Keep in sync with `LOCALE_COOKIE` in `middleware.ts`; duplicated instead of
// imported because importing the middleware module into the client bundle would
// pull `next/server` with it.
const LOCALE_COOKIE = "NEXT_LOCALE";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function LocaleSwitch({
  locale,
  t,
}: {
  locale: Locale;
  t: Dictionary["localeSwitch"];
}) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <nav
      aria-label={t.label}
      className="flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.14em]"
    >
      {locales.map((option) => {
        const active = option === locale;
        const target = switchLocalePath(pathname, option);
        return (
          <a
            key={option}
            href={target}
            aria-current={active ? "true" : undefined}
            onClick={(event) => {
              // Persist the explicit choice: the middleware only negotiates a
              // locale when the request has no prefix, and `/es`/`/en` already do.
              document.cookie = `${LOCALE_COOKIE}=${option}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
              const search = window.location.search;
              if (search) {
                // The `href` is computed from the pathname alone; keep active
                // catalog filters when the visitor switches language.
                event.preventDefault();
                router.push(`${target}${search}`);
              }
            }}
            className={
              active
                ? "rounded-full border border-accent px-2 py-1 text-accent"
                : "rounded-full border border-line px-2 py-1 text-muted transition-colors hover:border-accent hover:text-accent"
            }
          >
            {t[option]}
          </a>
        );
      })}
    </nav>
  );
}
