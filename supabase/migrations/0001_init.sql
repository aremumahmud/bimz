-- Bimz Hair — Supabase schema for account + non-purchase flows.
-- Safe to re-run (idempotent-ish): uses IF NOT EXISTS and OR REPLACE.

-- ── profiles ────────────────────────────────────────────────────────────
-- One row per auth user. The full client profile (intake answers, consent
-- flags, appointment, style, `completed` map) lives in `data` as JSONB so it
-- mirrors the app's ClientProfile without a wide column list.
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ── bookings ────────────────────────────────────────────────────────────
create table if not exists public.bookings (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  appointment_type  text,
  appointment_when  text,
  product_handle    text,
  is_custom         boolean not null default false,
  is_medical        boolean not null default false,
  status            text not null default 'requested',
  details           jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now()
);
create index if not exists bookings_user_idx on public.bookings (user_id);

-- ── custom_builds ───────────────────────────────────────────────────────
create table if not exists public.custom_builds (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  share_code   text,
  selections   jsonb not null default '{}'::jsonb,
  estimate     jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists custom_builds_user_idx on public.custom_builds (user_id);

-- ── saved_items (wishlist) ──────────────────────────────────────────────
create table if not exists public.saved_items (
  user_id     uuid not null references auth.users (id) on delete cascade,
  handle      text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, handle)
);

-- ── Row Level Security ──────────────────────────────────────────────────
alter table public.profiles       enable row level security;
alter table public.bookings       enable row level security;
alter table public.custom_builds  enable row level security;
alter table public.saved_items    enable row level security;

-- profiles: a user sees/edits only their own row (id = auth.uid())
drop policy if exists "profiles self" on public.profiles;
create policy "profiles self" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- bookings / custom_builds / saved_items: scoped by user_id
drop policy if exists "bookings self" on public.bookings;
create policy "bookings self" on public.bookings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "builds self" on public.custom_builds;
create policy "builds self" on public.custom_builds
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "saved self" on public.saved_items;
create policy "saved self" on public.saved_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── auto-create a profile row on signup ─────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
