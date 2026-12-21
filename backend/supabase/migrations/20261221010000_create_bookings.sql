create type public.booking_status as enum ('CONFIRMED', 'CANCELLED');

-- Readable ids that people can type into a chat. Seed data uses BK-1xx, so
-- real bookings start at 1001 and never collide with it.
create sequence public.booking_number_seq start 1001;

create table public.bookings (
  id text primary key default 'BK-' || nextval('public.booking_number_seq'),
  hotel_id text not null references public.hotels (id),
  guest_name text not null,
  guest_email text not null,
  check_in date not null,
  check_out date not null,
  nights integer not null generated always as (check_out - check_in) stored,
  -- Copied from the hotel, so later price changes do not affect this booking.
  price_per_night integer not null check (price_per_night >= 0),
  total_price bigint not null
    generated always as (price_per_night::bigint * (check_out - check_in)) stored,
  status public.booking_status not null default 'CONFIRMED',
  cancelled_at timestamptz,
  -- Sent by the client. UNIQUE is what stops two concurrent retries from both
  -- creating a booking. Null only for seed data.
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  check (check_out > check_in),
  check ((status = 'CANCELLED') = (cancelled_at is not null))
);

create index bookings_hotel_id_idx on public.bookings (hotel_id);

alter table public.bookings enable row level security;
revoke all on public.bookings from anon, authenticated;
revoke all on sequence public.booking_number_seq from anon, authenticated;
grant select, insert, update, delete on public.bookings to service_role;
grant usage on sequence public.booking_number_seq to service_role;
