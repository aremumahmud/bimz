-- Bimz Hair — Connected Customer Journey orchestration layer.
-- Adds the journey state model (spine = order_journeys), supporting operational
-- tables, staff roles, and an event log. Reuses the existing profiles/bookings/
-- custom_builds/saved_items from 0001. Safe to re-run.

-- ── Staff roles ─────────────────────────────────────────────────────────
alter table public.profiles add column if not exists role text not null default 'customer';
-- role ∈ ('customer','staff','admin')

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('staff','admin')
  );
$$;

-- ── Wig configuration (Flow 1 — initial preferences) ────────────────────
create table if not exists public.configurations (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users (id) on delete cascade,
  journey_type  text,                       -- fashion | medical
  size          text,
  texture       text,
  colour        text,
  length        text,
  notes         text,
  source        text default 'manual',      -- builder | profile | manual
  build_id      uuid references public.custom_builds (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists configurations_user_idx on public.configurations (user_id);

-- ── Final specification (Flow 4/7) ──────────────────────────────────────
create table if not exists public.specifications (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users (id) on delete cascade,
  consultation_id uuid references public.bookings (id) on delete set null,
  size            text,
  texture         text,
  colour          text,
  length          text,
  density         text,
  construction    text,
  cap             text,
  special         text,
  status          text not null default 'draft',   -- draft|confirmed|changed|cancelled
  created_by      uuid references auth.users (id),
  confirmed_at    timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists specifications_user_idx on public.specifications (user_id);

-- ── Order journey (THE SPINE) ───────────────────────────────────────────
create table if not exists public.order_journeys (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid references auth.users (id) on delete cascade,
  shopify_order_id      text,
  shopify_order_name    text,
  shopify_draft_order_id text,
  configuration_id      uuid references public.configurations (id) on delete set null,
  consultation_id       uuid references public.bookings (id) on delete set null,
  specification_id      uuid references public.specifications (id) on delete set null,
  final_price           numeric,
  price_source          text,   -- customer_selected | consultant_adjusted | custom_quote
  stage                 text not null default 'created',
  fulfilment_status     text not null default 'confirmed',
  costs                 jsonb not null default '{}'::jsonb,
  delivered_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index if not exists order_journeys_user_idx on public.order_journeys (user_id);
create index if not exists order_journeys_stage_idx on public.order_journeys (stage);
create index if not exists order_journeys_shopify_idx on public.order_journeys (shopify_order_id);

-- ── Suppliers + fulfilment tasks (Flow 7/8/9) ───────────────────────────
create table if not exists public.suppliers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text,
  notes       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.supplier_tasks (
  id                uuid primary key default gen_random_uuid(),
  order_journey_id  uuid references public.order_journeys (id) on delete cascade,
  supplier_id       uuid references public.suppliers (id) on delete set null,
  type              text,
  status            text not null default 'pending_supplier',
  -- pending_supplier|contacted|confirmed|received|rejected
  due_at            timestamptz,
  evidence          jsonb not null default '{}'::jsonb,
  draft             jsonb,
  sent_at           timestamptz,
  response          jsonb,
  created_at        timestamptz not null default now()
);
create index if not exists supplier_tasks_journey_idx on public.supplier_tasks (order_journey_id);
create index if not exists supplier_tasks_status_idx on public.supplier_tasks (status);

-- ── Quality checks (Flow 11) ────────────────────────────────────────────
create table if not exists public.quality_checks (
  id                uuid primary key default gen_random_uuid(),
  order_journey_id  uuid references public.order_journeys (id) on delete cascade,
  checklist         jsonb not null default '{}'::jsonb,
  decision          text,   -- approved | rework_required | rejected
  checked_by        uuid references auth.users (id),
  notes             text,
  created_at        timestamptz not null default now()
);
create index if not exists quality_checks_journey_idx on public.quality_checks (order_journey_id);

-- ── Shipments (Flow 12/13) ──────────────────────────────────────────────
create table if not exists public.shipments (
  id                 uuid primary key default gen_random_uuid(),
  order_journey_id   uuid references public.order_journeys (id) on delete cascade,
  user_id            uuid references auth.users (id) on delete cascade,
  carrier            text,
  tracking_number    text,
  shipping_date      timestamptz,
  estimated_delivery timestamptz,
  delivery_status    text default 'pending',
  delivered_at       timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists shipments_journey_idx on public.shipments (order_journey_id);

-- ── Aftercare (Flow 14/15) ──────────────────────────────────────────────
create table if not exists public.aftercare (
  id                uuid primary key default gen_random_uuid(),
  order_journey_id  uuid references public.order_journeys (id) on delete cascade,
  user_id           uuid references auth.users (id) on delete cascade,
  type              text not null default 'check_in',  -- check_in | maintenance
  scheduled_for     timestamptz,
  sent_at           timestamptz,
  response          text,
  classification    text,
  status            text not null default 'scheduled',
  created_at        timestamptz not null default now()
);
create index if not exists aftercare_journey_idx on public.aftercare (order_journey_id);
create index if not exists aftercare_due_idx on public.aftercare (status, scheduled_for);

-- ── Generic task queue ──────────────────────────────────────────────────
create table if not exists public.tasks (
  id                uuid primary key default gen_random_uuid(),
  order_journey_id  uuid references public.order_journeys (id) on delete cascade,
  user_id           uuid references auth.users (id) on delete set null,
  type              text,
  title             text,
  status            text not null default 'open',   -- open|in_progress|waiting|done|failed|cancelled
  waiting_on        text,                            -- supplier|customer|staff
  priority          text default 'normal',           -- critical|attention|normal
  assignee          uuid references auth.users (id),
  due_at            timestamptz,
  payload           jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now()
);
create index if not exists tasks_status_idx on public.tasks (status);
create index if not exists tasks_due_idx on public.tasks (due_at);

-- ── Event log / bus ─────────────────────────────────────────────────────
create table if not exists public.events (
  id                uuid primary key default gen_random_uuid(),
  type              text not null,
  user_id           uuid,
  order_journey_id  uuid references public.order_journeys (id) on delete cascade,
  payload           jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now()
);
create index if not exists events_journey_idx on public.events (order_journey_id);
create index if not exists events_type_idx on public.events (type);

-- ── Approvals (human-approval gates) ────────────────────────────────────
create table if not exists public.approvals (
  id                uuid primary key default gen_random_uuid(),
  type              text not null,  -- supplier_message|spec_change|quality|exception|business
  order_journey_id  uuid references public.order_journeys (id) on delete cascade,
  status            text not null default 'pending',  -- pending|approved|rejected
  payload           jsonb not null default '{}'::jsonb,
  decided_by        uuid references auth.users (id),
  decided_at        timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists approvals_status_idx on public.approvals (status);

-- ── Messages / conversations ────────────────────────────────────────────
create table if not exists public.messages (
  id                uuid primary key default gen_random_uuid(),
  order_journey_id  uuid references public.order_journeys (id) on delete set null,
  user_id           uuid references auth.users (id) on delete cascade,
  direction         text,   -- in | out
  channel           text,   -- email | note
  body              text,
  classification    text,
  created_at        timestamptz not null default now()
);
create index if not exists messages_user_idx on public.messages (user_id);

-- ── Settings (singleton business config) ────────────────────────────────
create table if not exists public.settings (
  id          int primary key default 1,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  constraint settings_singleton check (id = 1)
);
insert into public.settings (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;

-- ── Extend bookings (consultation record) ───────────────────────────────
alter table public.bookings add column if not exists brief jsonb;
alter table public.bookings add column if not exists notes text;
alter table public.bookings add column if not exists specification_id uuid references public.specifications (id) on delete set null;
alter table public.bookings add column if not exists configuration_id uuid references public.configurations (id) on delete set null;

-- ── Row Level Security ──────────────────────────────────────────────────
alter table public.configurations   enable row level security;
alter table public.specifications   enable row level security;
alter table public.order_journeys   enable row level security;
alter table public.suppliers        enable row level security;
alter table public.supplier_tasks   enable row level security;
alter table public.quality_checks   enable row level security;
alter table public.shipments        enable row level security;
alter table public.aftercare        enable row level security;
alter table public.tasks            enable row level security;
alter table public.events           enable row level security;
alter table public.approvals        enable row level security;
alter table public.messages         enable row level security;
alter table public.settings         enable row level security;

-- Customer-readable (own rows). Writes for these go through server routes.
drop policy if exists "configs self" on public.configurations;
create policy "configs self" on public.configurations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "specs read own" on public.specifications;
create policy "specs read own" on public.specifications
  for select using (auth.uid() = user_id or public.is_staff());

drop policy if exists "journeys read own" on public.order_journeys;
create policy "journeys read own" on public.order_journeys
  for select using (auth.uid() = user_id or public.is_staff());

drop policy if exists "shipments read own" on public.shipments;
create policy "shipments read own" on public.shipments
  for select using (auth.uid() = user_id or public.is_staff());

drop policy if exists "aftercare read own" on public.aftercare;
create policy "aftercare read own" on public.aftercare
  for select using (auth.uid() = user_id or public.is_staff());

drop policy if exists "messages read own" on public.messages;
create policy "messages read own" on public.messages
  for select using (auth.uid() = user_id or public.is_staff());

-- Staff-only tables: readable only by staff; all writes via service-role routes.
drop policy if exists "suppliers staff" on public.suppliers;
create policy "suppliers staff" on public.suppliers for select using (public.is_staff());

drop policy if exists "supplier_tasks staff" on public.supplier_tasks;
create policy "supplier_tasks staff" on public.supplier_tasks for select using (public.is_staff());

drop policy if exists "quality staff" on public.quality_checks;
create policy "quality staff" on public.quality_checks for select using (public.is_staff());

drop policy if exists "tasks staff" on public.tasks;
create policy "tasks staff" on public.tasks for select using (public.is_staff());

drop policy if exists "events staff" on public.events;
create policy "events staff" on public.events for select using (public.is_staff() or auth.uid() = user_id);

drop policy if exists "approvals staff" on public.approvals;
create policy "approvals staff" on public.approvals for select using (public.is_staff());

drop policy if exists "settings staff" on public.settings;
create policy "settings staff" on public.settings for select using (public.is_staff());
