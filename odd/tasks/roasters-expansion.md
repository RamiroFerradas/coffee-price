# Roasters expansion — 5 new stores + flat&white repair

Branch: master · Delivery: single-pr (each task is a work-unit commit) · Test runner: `npm test` (vitest), plus `npx tsc --noEmit` and `npm run lint`

## Specs

S1. `flatnwhite` must scrape again and reach production: the site dropped its WooCommerce JSON-LD and now exposes the WooCommerce Store API, so the store moves from `woocommerce-html` to `woocommerce-api` against category "Café de especialidad" (id 17). Expected rows: 6 (Box 3 Cafés 350 g, Colombia Tolima 1 kg + 250 g, Burundi 250 g, Etiopía 250 g, Ruanda 250 g). Product names lose the `| flat&white Argentina` suffix.

S2. `mistizal` (Mistizal Tostamos Café, https://mistizalcafe.com) as Tiendanube over `/productos/` with query pagination: 4 pages, 32 coffee rows after excluding the two COLECCIÓN subscriptions, the remera and the two Oatly milks. Every bag states its size in the name (`x 250 gr`, `x 500 gr`, `x 1 kg`), and that name wins over the LD shipping weight (0.28 kg for every size).

S3. `caferegistrado` (Café Registrado, https://www.caferegistrado.com) as Tiendanube over `/cafe/` with query pagination: 4 pages, 26 coffee rows, all 250 g. The 12 DRIP BAG products carry no grammage and are excluded.

S4. `perseverancia` (Perseverancia Tostadores, https://perseveranciatostadores.com.ar) as `woocommerce-api` over category "Cafe de origen" (79): 10 rows covering every bag size — 5 × 250 g (`x Cuarto`) and 5 × 1 kg (`x Kilo`). The API ships no weight, so `x Cuarto` needs a store-scoped 250 g alias and `x Kilo` keeps parsing through `parseGrams`.

S5. `kissaten` (Kissaten Tostador, Buenos Aires) has no store of its own; prices live on its hola.menu carta. New `hola-menu` platform reads the "Café en grano" section: 9 coffees × (250 g, 1 kg) = 18 rows from `data-hm-vars` / `data-hm-vprices`.

S6. `mieltostadores` (Miel Tostadores, https://mieltostadores.com) runs a custom Laravel shop. New `html-cards` platform reads `/tienda/cafes`: 6 coffees at their default 250 g price; the two `Pack Degustación` boxes are excluded because their name states 125 g while the box totals 250 g/500 g. The 500 g/1 kg prices only exist behind Livewire `selectOption` calls that 404 on `/livewire/update`, so only the default size is scrapeable.

S7. Every store reaches production with rows; `npm test`, `npx tsc --noEmit` and `npm run lint` stay green, and each new store is covered by a unit test over a committed fixture.

## Tasks

| ID | Spec | Route | Status | Commit |
|----|------|-------|--------|--------|
| T1 | S1 | inline | done | 97d30be |
| T2 | S2, S3 | inline | done | 97d30be |
| T3 | S4 | inline | done | 97d30be |
| T4 | S5 | inline | done | 97d30be |
| T5 | S6 | inline | done | 97d30be |
| T6 | S7 | inline | done | 97d30be (pending push + prod scrape) |

## Log

L1 (2026-11-30, user): "mistizal / flatn'white / registrado / kissaten / perseverancia / miel tostadores quiero agregar estos tostadores al scraper, haz el analisis que haga falta. flat white ya loteniamos recuerdo" → "arranca todos, con todas sus dosis de bolsas de cafe. flat white revisa en produccion peor no lo veo que aparzca https://quierocafe.shop/es"

L2: Confirmed in production Supabase: `products` has 0 rows for `flatnwhite` (and 0 for `ruffocoffee`). Live scrape returns 0 rows locally. Root cause: flatnwhite.com was rebuilt — the archive page and the product pages no longer emit Product JSON-LD, so `urlsFromArchive` discovers nothing. The store now serves the WooCommerce Store API with category 17.

L3: Live verification of the new registry (2026-11-30): flatnwhite 5, mistizal 29, caferegistrado 23, perseverancia 10, kissaten 15, mieltostadores 6. Ruanda (flatnwhite) and three Café Registrado coffees are out of stock right now, so they drop out of those counts.

L4 (2026-12-09, user): "Quiero https://hola.menu/kissatentostador#cafe-en-grano borrar este tostador ya que la web es media fea, o sino ver de llevar a la seccion de granos ya que es una landing page media rara, pero yo optaria por suprimirlo" + "ademas no tiene fotos los items" → Kissaten is removed entirely: store entry, `StoreId`, `hola-menu` platform, `holamenu.ts`, its fixture and tests, plus the 15 `products` rows for `store='kissaten'` in production Supabase (verified 0 remaining). Registry is now 22 stores. The hola.menu source never exposed images, so every card fell back to the empty placeholder.

L5 (2026-12-09, user): "https://cofijaus.com.ar/producto/brasil-descafeinado-500-grs/ revisa esto, el scrapeo muestra otro precio" → Cofi Jaus' Store API returns `price` = exactly half the regular price (2.625.000 cents = $26.250 for a $52.500 bag) even on products that are on sale, while its product page charges `sale_price` ($42.000, regular $52.500 crossed out). `wooEffectivePrice` now trusts `price` only when it matches the regular price or a real sale; otherwise it uses the `sale_price`/`regular_price` pair. Applied to variations too.

