# Backlog — Reddit launch feedback

Captured from the r/CafeteAR launch post and its comment thread. Each item records
what was asked, whether the current code already covers it, and a rough size.
Quotes are verbatim from Reddit (Spanish, as written); the rest of the document is English.

## Source

| Field | Value |
|---|---|
| Post | https://www.reddit.com/r/CafeteAR/comments/1y976kq/ |
| Title | "Web para rastrear precios de cafés" (flair: Tutorial 📐) |
| Author | u/Realistic_Bet5719 |
| Posted | 2026-11-30 (captured 2026-12-01) |
| Reception | 7 upvotes · 89% upvoted · 9 comments |
| Site | https://quierocafe.shop/ |
| Registry size at capture | 22 store ids in `src/scrapers/stores.ts` |

Thread participants with substantive feedback: u/Neat-Practice-4378, u/GastonGC
(two rounds), u/ElClubDelCafeArg, u/No_Belt_3216.

## Status

Plan and commits: `odd/tasks/reddit-backlog.md`.

| # | Item | Status |
|---|---|---|
| 1 | Language switch | Done — `1351a51` |
| 2 | Weight filter: range chip + expander | Done — `abc46b6` |
| 3 | Free-shipping threshold | Done — `99b1e1a` |
| 4 | El Club del Café | Done — `ad0c582` (24 rows live) |
| 5 | Shipping calculator by postal code | **Not built** — needs a per-store rate API that does not exist; the gap/threshold part landed in #3 |
| 6 | Email for real price drops | Done — `e9b65f6` (needs the migration + Resend keys to go live) |
| 7 | KC futures reference | Done — `50e629a` |

Also raised from the same thread: vertical bags were cropped by `object-cover`.
Both fixes were rejected on taste — a white panel left visible bands, and a
blurred backdrop behind the photo looked out of focus — so the cards keep the
original cropped photo. Revisit only with a photo source that ships square or
pre-cropped images.

---

## P1 — Fixes and cheap wins

### 1. Language: the site "only loads in English" and the switch is missing

> "Solo me carga en inglés la web, y tenes escondido el switch de idioma, así que no puedo pasarla a español."
> — u/GastonGC

Verified state:

- `src/i18n/config.ts` already declares `defaultLocale = "es"` with `locales = ["es", "en"]`.
- `middleware.ts` redirects every unmatched path through `resolveLocale(accept-language, NEXT_LOCALE cookie)` and then **writes** `NEXT_LOCALE` with `maxAge` of one year.
- There is **no language switcher anywhere** in `src/components` or `src/app` (grep for locale links returns nothing). The switch is not hidden — it does not exist.

Consequence: a visitor with an English browser lands on `/en` and the cookie pins
that for a year, even after they change their browser language. The only escape is
editing the cookie or hand-typing `/es`.

There is also a copy inconsistency to fix along with it: the privacy page tells the
visitor that `NEXT_LOCALE` exists "to remember whether you chose Spanish or
English" (`src/i18n/dictionaries/es.ts:129`, `en.ts:128`), but nothing on the site
lets anyone choose.

Two independent decisions to make:

1. Add a visible ES/EN switcher (header or footer) that sets `NEXT_LOCALE` and
   navigates to the matching path — this is the actual blocker for the user above.
2. Decide whether auto-redirect by `Accept-Language` is still wanted for an
   Argentina-first product where Spanish is the default anyway. Keeping the
   negotiation is fine **only** once the switcher exists.

Size: small (one client component + dictionary labels + tests over `resolveLocale`
already exist in `src/i18n/__tests__`).

### 2. Weight filter has too many chips once you pass 1 kg

> "Los filtros por ej, no necesitas todas esas medidas ahí.. capaz que con las estandar queda más comodo y después dentro de +1kg podes abrir un submenu con el random que vende 1,25 o 2,8kg."
> — u/GastonGC

Verified state:

- Sub-kilo values are already bucketed into `GRAM_BUCKETS = [100, 125, 250, 500, 750]` in `src/lib/format.ts`.
- Values `>= 1000` are deliberately kept **exact** (`bucketGrams` returns `grams` unchanged), so every store that sells 1 kg, 1,25 kg, 2 kg, 2,8 kg adds its own permanent chip in `catalog-filters.tsx`.

The complaint is therefore precise and real: it is the kg side, not the gram side.

Proposal: bucket the kilo range too (1 kg, 2 kg, 3 kg+), and move the exact kg
values behind a "+1 kg → más medidas" expander. `bucketGrams` is the single place
to change; `normalizeGramValues` already canonicalizes `?grams=` bookmarks, so old
URLs keep resolving.

Size: small.

### 3. Free-shipping threshold, not just the flag

> "Y si tenes forma de poner cuanto hay que gastar para envio gratis sería un 10... sino medio que nunca vas a pagar el precio publicado."
> — u/GastonGC

Verified state: the model has `free_shipping: boolean`, `shipping_note: string` and
a per-store `shippingPolicy`, rendered by `product-card.tsx`. There is no free-shipping
**amount**, so the card cannot say "te faltan $X para envío gratis".

This is the highest-value data item in the thread: without the threshold, the
published `price_per_kg` is not the price anyone actually pays.

Implementation note: needs a per-store field (threshold + whether it is a store-wide
minimum) in the store registry, scraped where the store publishes it and hardcoded
as a documented default where it does not. Showing a wrong threshold is worse than
showing none.

Size: medium.

### 4. El Club del Café offered a product feed instead of scraping

> "nosotros tostamos y vendemos online a todo el país (el club del café). tenemos un feed con todos los productos y precios actualizados, si querés te lo paso así no tenés que scrapear"
> — u/ElClubDelCafeArg

> "Dale lo agrego!" — u/Realistic_Bet5719

The store is not in the registry. Two parts, and the first is the one that is
purely in our hands:

1. Ask for the feed URL and add the store.
2. If the feed exists, add a feed-ingest path next to the existing scrapers
   (a `json-feed`/`xml-feed` platform) instead of a brittle HTML scraper. The
   `scrapeStore` dispatcher already isolates per-store failures, so a new platform
   module is additive.

Size: small to add the store, depends on the feed shape for the ingest path.

---

## P2 — Bigger features

### 5. Shipping calculator by postal code

> "se me ocurre rápidamente que se ingrese el cp en la web y con ese mismo consultar el envio de cada sitio." — u/Realistic_Bet5719

> "Tal cual, podes poner un 'Calcular Envío' y con un modal chiquito preguntás CP y listo, o un campo escondido que se abre solo en calcular envío." — u/GastonGC

No shipping calculation exists today: only the static `shippingPolicy`/`free_shipping`
labels from item 3.

Honest constraint: shipping cost lives behind each store's cart or checkout, with
different carriers and no shared API. Realistic v1 is a per-store "how to calculate"
link that opens the store with the CP already needed, and only stores that expose a
queryable rate get a real number. Do not promise a number the site cannot compute —
that is the same trust problem as a wrong free-shipping threshold.

Size: large, and probably should ship after item 3.

### 6. Retention: email capture for real promos only

> "El problema mas grande que veo con estas cosas es que uno se olvida que existen. Tal vez si pedís el email y SOLO lo usás para notificar cuando hay promos o algo así en algun tipo de café (promos reales, sino vas a spam a los 10 minutos), creo que podes lograr visitas recurrentes."
> — u/GastonGC

No email capture, no newsletter and no notification infrastructure exists.

Recommended shape given the explicit warning: capture the email with an explicit
purpose statement ("notificaciones de bajadas de precio, no más de X por mes"), and
only send when a tracked product drops below a threshold the user chose. That is the
feature people asked for (price drops), not a marketing list.

Dependencies before any code: consent text, privacy policy update
(`src/app/[locale]/privacy`), unsubscribe path, and a provider choice.

Size: large.

---

## P3 — Nice to have

### 7. Arabica futures (KC) as market context

> "le podes agregar la cotizacion internacional del grando de cafe para saber si debe bajar o subir, el codigo de ticker es kc en tradingview y podes por cambaiar la unidad de lb a kg hoy cotiza 6,24 el kilo, hace un año estaba 9,64 usd, también existen otras paginas para traer el dato del futuro del cafe, todo depende de africa y brasil."
> — u/No_Belt_3216

Design notes before touching this:

- KC on TradingView is Arabica C futures, quoted in **US cents per pound**; the
  kilogram conversion is `× 2.20462`, which is how the comment arrives at ~USD 6,24/kg.
- That price is **green (unroasted) coffee**, not a roasted retail price. Roasting
  loses roughly 15–20% of mass and adds packaging, labour, margin and Argentine
  taxes, so it must be labelled as market context, never as a price prediction or a
  "should cost" indicator.
- Any display needs a source and a capture timestamp; a stale quote presented as
  current is worse than no quote.

Size: medium, and it is a presentation feature — it does not change any store data.

---

## Already resolved in the thread

### 8. The six roasters requested in the comments

> "te sumo algunos que pedí este tiempo y no estan / mistizal / flatn'white / registrado / kissaten / perseverancia / miel tostadores"
> — u/Neat-Practice-4378

All six were implemented in `97d30be` and are documented in
`odd/tasks/roasters-expansion.md` (S2–S6). Remaining work on that document is only
the pending push and production scrape (T6), not new scraping work.

---

## Suggested order

| Order | Item | Why |
|---|---|---|
| 1 | Language switcher (#1) | Blocks a Spanish-speaking visitor from using the site at all |
| 2 | Weight filter bucketing (#2) | Small, self-contained, visible to every visitor |
| 3 | El Club del Café (#4) | Store growth is the core product value, and the owner volunteered |
| 4 | Free-shipping threshold (#3) | Fixes a misleading comparison |
| 5 | Shipping calculator (#5) | Only after #3, and only where a real rate is available |
| 6 | Email / price-drop alerts (#6) | Needs consent and policy work first |
| 7 | KC futures (#7) | Context, not a differentiator |
