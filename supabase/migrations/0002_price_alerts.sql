-- Price alerts: a visitor asks to be mailed when a coffee drops below a price
-- per kg, optionally scoped to one roaster. Nothing is sent until the address
-- confirms the subscription, and every message carries an unsubscribe token.
create table if not exists price_alerts (
  id                  uuid primary key default gen_random_uuid(),
  email               text not null,
  store               text,
  target_price_per_kg int  not null check (target_price_per_kg > 0),
  confirm_token       uuid not null default gen_random_uuid(),
  unsubscribe_token   uuid not null default gen_random_uuid(),
  confirmed_at        timestamptz,
  unsubscribed_at     timestamptz,
  last_notified_at    timestamptz,
  created_at          timestamptz not null default now()
);

-- One live subscription per address/store/target; re-submitting the same form
-- is a no-op instead of a second row.
create unique index if not exists price_alerts_unique_idx
  on price_alerts (lower(email), coalesce(store, ''), target_price_per_kg);

create index if not exists price_alerts_confirm_idx on price_alerts (confirm_token);
create index if not exists price_alerts_unsubscribe_idx on price_alerts (unsubscribe_token);

-- No policy on purpose: only the service role (server) touches this table.
alter table price_alerts enable row level security;
