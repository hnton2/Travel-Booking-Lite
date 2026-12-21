create extension if not exists unaccent with schema extensions;

-- unaccent() is only STABLE, so Postgres refuses it in a generated column.
-- Naming the dictionary explicitly makes the result fixed, hence IMMUTABLE here.
create function public.normalize_text(value text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, value));
$$;
-- Functions in public are callable through the Data API by default.
revoke execute on function public.normalize_text(text) from public, anon, authenticated;
grant execute on function public.normalize_text(text) to service_role;

create table public.hotels (
  id text primary key,
  name text not null,
  city text not null,
  -- "Đà Nẵng" -> "da nang", so users can search with or without accents.
  city_search text not null generated always as (public.normalize_text(city)) stored,
  address text not null,
  description text not null default '',
  -- VND has no minor unit, so an integer is exact.
  price_per_night integer not null check (price_per_night >= 0),
  rating numeric(2, 1) check (rating between 0 and 5),
  amenities text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index hotels_price_per_night_idx on public.hotels (price_per_night, id);

-- Only the backend (service_role, which bypasses RLS) may touch this table.
-- RLS on with no policy keeps the public anon/authenticated keys out.
alter table public.hotels enable row level security;
revoke all on public.hotels from anon, authenticated;
grant select, insert, update, delete on public.hotels to service_role;
