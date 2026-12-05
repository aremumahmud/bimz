-- Consultation availability engine.
--  • booking_settings      — single-row config (timezone, slot length, lead time, horizon)
--  • availability_windows  — recurring weekly open hours (shop-local minutes from midnight)
--  • availability_blackouts— specific closed days (holidays / time off)
--  • bookings.slot_start   — canonical UTC instant of the chosen slot, with a unique index
--    so two customers can never hold the same slot, even in a race.
-- Reads happen server-side via the service-role client, so no public SELECT policy is
-- needed; RLS stays on (staff/service-role only).

create table if not exists public.booking_settings (
  id               smallint primary key default 1,
  timezone         text not null default 'America/Chicago',
  slot_minutes     int  not null default 60  check (slot_minutes between 5 and 480),
  lead_hours       int  not null default 24  check (lead_hours >= 0),
  max_advance_days int  not null default 60  check (max_advance_days between 1 and 365),
  updated_at       timestamptz not null default now(),
  constraint booking_settings_one_row check (id = 1)
);
insert into public.booking_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.availability_windows (
  id         uuid primary key default gen_random_uuid(),
  weekday    smallint not null check (weekday between 0 and 6),   -- 0 = Sunday
  start_min  int not null check (start_min between 0 and 1440),
  end_min    int not null check (end_min   between 0 and 1440),
  created_at timestamptz not null default now(),
  constraint window_end_after_start check (end_min > start_min)
);
create index if not exists availability_windows_weekday_idx on public.availability_windows (weekday);

create table if not exists public.availability_blackouts (
  day        date primary key,
  reason     text,
  created_at timestamptz not null default now()
);

-- Guest bookings post a null user_id (the route supports guests), so the column
-- must be nullable — it was NOT NULL, which silently broke guest bookings.
alter table public.bookings alter column user_id drop not null;

-- Canonical slot instant + atomic one-booking-per-slot (cancelled bookings free the slot).
alter table public.bookings add column if not exists slot_start timestamptz;
create unique index if not exists bookings_slot_unique
  on public.bookings (slot_start)
  where slot_start is not null and status <> 'cancelled';

alter table public.booking_settings     enable row level security;
alter table public.availability_windows  enable row level security;
alter table public.availability_blackouts enable row level security;
-- No policies: only the service-role admin client (API) reads/writes these.

-- Seed a sensible default week (Tue–Sat, 10:00–17:00 shop-local) if none exist yet,
-- so the booking page isn't empty before the admin sets hours. Safe to edit/delete.
insert into public.availability_windows (weekday, start_min, end_min)
select w, 600, 1020
from (values (2),(3),(4),(5),(6)) as t(w)
where not exists (select 1 from public.availability_windows);
