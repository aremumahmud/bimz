-- Consultation prep forms, reviews, and a public uploads bucket. Accessed by
-- customers via tokens through service-role API routes; staff read in admin.

create table if not exists public.consultation_prep (
  id           uuid primary key default gen_random_uuid(),
  token        uuid not null unique default gen_random_uuid(),
  booking_id   uuid references public.bookings (id) on delete set null,
  user_id      uuid references auth.users (id) on delete set null,
  email        text,
  name         text,
  status       text not null default 'sent',   -- sent | submitted
  responses    jsonb not null default '{}'::jsonb,
  images       text[] not null default '{}',
  created_at   timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists consultation_prep_booking_idx on public.consultation_prep (booking_id);

create table if not exists public.reviews (
  id               uuid primary key default gen_random_uuid(),
  token            uuid not null unique default gen_random_uuid(),
  order_journey_id uuid references public.order_journeys (id) on delete set null,
  user_id          uuid references auth.users (id) on delete set null,
  name             text,
  rating           int,
  body             text,
  status           text not null default 'requested',  -- requested | submitted | published
  created_at       timestamptz not null default now(),
  submitted_at     timestamptz
);
create index if not exists reviews_status_idx on public.reviews (status);

alter table public.consultation_prep enable row level security;
alter table public.reviews           enable row level security;

drop policy if exists "prep staff" on public.consultation_prep;
create policy "prep staff" on public.consultation_prep for select using (public.is_staff());

drop policy if exists "reviews staff" on public.reviews;
create policy "reviews staff" on public.reviews for select using (public.is_staff());
-- Published reviews are world-readable (for showing on the site later).
drop policy if exists "reviews published public" on public.reviews;
create policy "reviews published public" on public.reviews for select using (status = 'published');

-- Public uploads bucket for prep-form photos.
insert into storage.buckets (id, name, public)
values ('bimz-uploads', 'bimz-uploads', true)
on conflict (id) do nothing;
