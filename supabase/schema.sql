-- Initial public catalogue. Account migration and write policies are deliberately separate.
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  tagline text not null default '' check (char_length(tagline) <= 200),
  contact_phone text not null check (contact_phone ~ '^260[579][0-9]{8}$'),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index stores_owner_idx on public.stores(owner_id);
create table public.listings (
  id bigint generated always as identity (start with 1000000000) primary key
    check (id <= 9007199254740991),
  store_id uuid not null references public.stores(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 150),
  description text not null check (char_length(description) between 1 and 5000),
  price numeric(12,2) not null check (price > 0),
  category text not null check (category in ('phones','electronics','cars','shoes','appliances','fashion','jewellery')),
  condition text not null check (condition in ('New','Used - Like New','Used - Good','Used - Fair')),
  location text not null check (char_length(location) between 1 and 150),
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  status text not null default 'draft' check (status in ('draft','active','sold','removed')),
  created_at timestamptz not null default now()
);
create index listings_store_idx on public.listings(store_id);
create index listings_active_created_idx on public.listings(created_at desc) where status = 'active';
alter table public.stores enable row level security;
alter table public.listings enable row level security;
revoke all on public.stores, public.listings from anon, authenticated;
grant select (id, name, tagline, contact_phone, published) on public.stores to anon, authenticated;
grant select on public.listings to anon, authenticated;
create policy "Read published stores" on public.stores for select to anon, authenticated using (published);
create policy "Read active public ads" on public.listings for select to anon, authenticated
using (status = 'active' and exists (
  select 1 from public.stores where stores.id = listings.store_id and stores.published
));

