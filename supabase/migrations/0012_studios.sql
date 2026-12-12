-- In-person studios (Frisco, Oakville, …), editable in Admin → Availability.
--
-- The PRIMARY studio (Frisco) keeps using the original tables
-- (booking_settings.timezone, availability_windows, availability_blackouts) and
-- also hosts virtual consultations. Other studios get their own hours in
-- studio_windows / studio_blackouts. This keeps the deployed live version (which
-- reads every row of availability_windows) unaffected: Oakville hours never leak
-- into the Frisco calendar. Fold the two together once live runs this code.
--
-- Additive and safe to run while the current live version is serving.

create table if not exists public.studios (
  id          text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name        text not null,                         -- "Oakville Studio"
  place       text not null,                         -- "Oakville, Ontario"
  blurb       text,                                  -- one line under the name on /booking
  phone       text,                                  -- shown for "book by phone" studios
  booking     text not null default 'phone' check (booking in ('online', 'phone', 'hidden')),
  timezone    text not null default 'America/Toronto',
  is_primary  boolean not null default false,
  sort        smallint not null default 0,
  updated_at  timestamptz not null default now()
);
create unique index if not exists studios_one_primary on public.studios (is_primary) where is_primary;

insert into public.studios (id, name, place, blurb, phone, booking, timezone, is_primary, sort) values
  ('frisco',   'Frisco Studio',   'Frisco, Texas',    'A private, hands-on fitting in Frisco, Texas',     '+1 (832) 359-9658', 'online', 'America/Chicago', true,  0),
  ('oakville', 'Oakville Studio', 'Oakville, Ontario', 'A private, in-person fitting in Oakville, Ontario', '+1 (437) 328-9860', 'phone',  'America/Toronto', false, 1)
on conflict (id) do nothing;

create table if not exists public.studio_windows (
  id         uuid primary key default gen_random_uuid(),
  studio_id  text not null references public.studios (id) on delete cascade,
  weekday    smallint not null check (weekday between 0 and 6),
  start_min  int not null check (start_min between 0 and 1440),
  end_min    int not null check (end_min between 0 and 1440),
  created_at timestamptz not null default now(),
  constraint studio_window_end_after_start check (end_min > start_min)
);
create index if not exists studio_windows_studio_idx on public.studio_windows (studio_id, weekday);

create table if not exists public.studio_blackouts (
  studio_id  text not null references public.studios (id) on delete cascade,
  day        date not null,
  reason     text,
  created_at timestamptz not null default now(),
  primary key (studio_id, day)
);

-- Which calendar a booking belongs to. NULL = the primary studio (all existing
-- rows, and anything the current live version writes).
alter table public.bookings add column if not exists studio_id text references public.studios (id) on delete set null;

-- One booking per slot PER CALENDAR (was: per slot overall), so Frisco and
-- Oakville can both have a 10:00. Same behaviour for rows without a studio.
drop index if exists public.bookings_slot_unique;
create unique index bookings_slot_unique
  on public.bookings ((coalesce(studio_id, 'frisco')), slot_start)
  where slot_start is not null and status <> 'cancelled';

alter table public.studios          enable row level security;
alter table public.studio_windows   enable row level security;
alter table public.studio_blackouts enable row level security;
revoke all on public.studios, public.studio_windows, public.studio_blackouts from anon, authenticated;
-- No policies: only the service-role client (server routes) reads/writes these.
