# Reddit launch backlog — all seven items

Branch: `feat/reddit-backlog` · Delivery: single-pr (one work-unit commit per item) · Test runner: `npm test` (vitest), plus `npx tsc --noEmit` and `npm run lint`

Source of every requirement: `odd/backlog.md` (r/CafeteAR thread, captured 2026-12-01).

## Specs

S1. A visible ES/EN language switcher exists on every public page (home, trust pages) and changes the locale without losing the current path. Switching writes the `NEXT_LOCALE` cookie so the `middleware.ts` negotiation respects the choice on subsequent visits. The switcher is keyboard reachable and exposes the current locale via `aria-current`. The switch-path computation is a pure function with unit tests covering the home path, a nested path and an unknown path.

S2. The weight filter keeps only standard chips (100 g, 125 g, 250 g, 500 g, 750 g, 1 kg) plus a range chip "Más de 1 kg"; the exact kilo weights (1,25 kg, 2 kg, 2,8 kg …) move behind a "Más medidas" expander inside that range. Filtering by "Más de 1 kg" matches every product over 1000 g; filtering by an exact kilo chip matches only that exact weight. Legacy `?grams=450` bookmarks keep resolving to the 500 g chip and `?grams=1250` keeps resolving to 1,25 kg.

S3. El Club del Café (`elclubdelcafe.com.ar`) is scraped as a new `product-group-jsonld` platform: discovery from the `/cafe/` listing, one row per `hasVariant`, grammage from the variant `weight` (GRM), price from `offers.price`, out-of-stock variants read from `offers.availability`. `combo-` slugs are excluded because a combo mixes bag sizes. The store reaches production with rows and is covered by an offline test over a committed fixture.

S4. Each store may declare `freeShippingFrom` (ARS). The product card shows how much is missing to reach the threshold when the product is below it and the store has one, and shows the number of units that reach it when two or more are needed. Stores whose policy is not a spend threshold declare nothing and show nothing extra.

S5. `/alertas` lets a visitor subscribe to a price-per-kg threshold, optionally scoped to one roaster. Subscriptions need a double opt-in: the confirmation email must be clicked before any notification is sent, and every email carries a working unsubscribe link. The confirmation and unsubscribe tokens are unguessable, and the endpoint returns `503` with a typed error when no email provider is configured instead of pretending success. A daily job notifies matched alerts at most once every 7 days.

S6. The privacy page describes the alert subscription (email, threshold, roaster, confirm/unsubscribe tokens) instead of claiming the site collects no email. This is a hard requirement of S5: the current copy would become untrue.

S7. The home page shows an Arabica reference price (ICE `KC=F`) as market context: value converted from US cents per pound to USD per kilogram, the change against the previous close, the source name and the capture time, plus a note stating that it is green coffee and not a retail price. When the quote is unavailable the block does not render at all.

S8. `npm test`, `npx tsc --noEmit` and `npm run lint` stay green after every task.

## Tasks

| ID | Spec | Route | Status | Commit |
|----|------|-------|--------|--------|
| T1 | S1 | inline | done | 1351a51 |
| T2 | S2 | inline | done | abc46b6 |
| T3 | S3 | inline | done | ad0c582 |
| T4 | S4 | inline | done | 99b1e1a |
| T5 | S5, S6 | inline | done | e9b65f6 |
| T6 | S7 | inline | done | 50e629a |
| T7 | S8 | inline | done | final run on this branch |

## Log

L1 (2026-12-01, user): "arranca por absolutamente todos" — after the backlog capture in `odd/backlog.md`.

L2: Item 5 of the backlog ("calculador de envío por CP") is split: the part that depends only on data we own (threshold, gap, units needed) lands in T4. A real carrier quote needs a per-store rate API that does not exist, so no CP calculator is built — a CP field that cannot compute a rate would be worse than none. Recorded here so the omission is deliberate, not silent.

L3: El Club del Café publishes `schema.org/ProductGroup` with `hasVariant` (size, `weight.value` in GRM, `offers.price`, `offers.availability`) plus per-region `shippingDetails.shippingRate`. That makes the store scrapeable today without waiting for the feed they offered, and it is the one store where a real shipping rate could be wired later.

L4: `KC=F` resolves on Yahoo Finance (`query1.finance.yahoo.com/v8/finance/chart/KC=F`, currency `USX` = cents per pound). Stooq's `kc.f` returns 404, so Yahoo is the source.

L5: The thread's own number for KC is wrong and the panel must not repeat it: 624 cents per pound is 6.24 **USD per pound**, which is 13.76 USD per kilogram (a pound is 0.4536 kg). Reading it as 6.24 "per kilo" understates the price by a factor of 2.2. `centsPerPoundToUsdPerKg` is pinned by a test stating that conversion.

L6: Deliberate scope change on S2: the gram chips row lost its horizontal scroll and now wraps, because the "Más medidas" expander has to stay reachable on a phone. Old `?grams=450` still resolves to 500 g; `?grams=1250` stays exact.

L7: Alerts are inert until two owner steps happen, both outside the repo: apply `supabase/migrations/0002_price_alerts.sql` to the project, and set `RESEND_API_KEY` + `ALERTS_FROM`. Until then `/api/alerts` answers `503 email_not_configured` and the page says so, which is the honest state rather than a form that silently swallows addresses.
