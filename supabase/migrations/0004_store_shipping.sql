-- Free-shipping metadata extracted from each store's own page during scraping.
-- The UI falls back to the thresholds and policies in stores.ts when a store
-- has no row here or the table has not been created yet.
create table if not exists store_shipping (
  store              text primary key,
  free_shipping_from int,
  shipping_policy    text,
  fetched_at         timestamptz not null default now()
);
alter table store_shipping enable row level security;
create policy "public read" on store_shipping for select using (true);
