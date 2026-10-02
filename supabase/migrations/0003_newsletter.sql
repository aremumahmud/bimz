-- Newsletter: subscribers + campaigns. Writes happen through service-role API
-- routes; staff can read in the admin. Safe to re-run.

create table if not exists public.newsletter_subscribers (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique,
  name        text,
  source      text default 'form',       -- form | signup | import
  subscribed  boolean not null default true,
  unsub_token uuid not null default gen_random_uuid(),
  created_at  timestamptz not null default now()
);
create index if not exists newsletter_subscribers_sub_idx on public.newsletter_subscribers (subscribed);

create table if not exists public.newsletter_campaigns (
  id             uuid primary key default gen_random_uuid(),
  subject        text not null,
  html           text not null,
  audience_count int not null default 0,
  sent_count     int not null default 0,
  status         text not null default 'draft',  -- draft | sending | sent | failed
  created_by     uuid references auth.users (id),
  sent_at        timestamptz,
  created_at     timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;
alter table public.newsletter_campaigns   enable row level security;

drop policy if exists "newsletter subs staff" on public.newsletter_subscribers;
create policy "newsletter subs staff" on public.newsletter_subscribers for select using (public.is_staff());

drop policy if exists "newsletter camp staff" on public.newsletter_campaigns;
create policy "newsletter camp staff" on public.newsletter_campaigns for select using (public.is_staff());
