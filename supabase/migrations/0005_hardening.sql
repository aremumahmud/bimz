-- Security & reliability hardening (audit remediation).
-- Private storage, durable consent, webhook/AI idempotency, email logging,
-- aftercare opt-out, review photos.

-- 1) Make the uploads bucket PRIVATE (medical/consult photos were world-readable).
update storage.buckets set public = false where id = 'bimz-uploads';

-- 2) Durable, append-only consent records (signature capture; never mutated).
create table if not exists public.consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users (id) on delete set null,
  booking_id   uuid references public.bookings (id) on delete set null,
  type         text not null,                 -- consult_fitting | photo | billing | rep_authority
  signed_name  text not null,
  on_behalf    text,                           -- helper/guardian name + relationship, if any
  signed_at    timestamptz not null default now(),
  ip           text,
  user_agent   text,
  payload      jsonb not null default '{}'::jsonb
);
create index if not exists consents_user_idx on public.consents (user_id);
alter table public.consents enable row level security;
drop policy if exists "consents own" on public.consents;
create policy "consents own" on public.consents for select using (auth.uid() = user_id or public.is_staff());
-- No client insert/update/delete policy: writes happen only via the service-role route.

-- 3) Webhook dedupe (replayed Shopify deliveries must be no-ops).
create table if not exists public.processed_webhooks (
  webhook_id   text primary key,              -- X-Shopify-Webhook-Id
  topic        text,
  processed_at timestamptz not null default now()
);
alter table public.processed_webhooks enable row level security;  -- no policies: service-role only

-- 4) Persisted AI proposals (approval bound to the exact proposed action; one-shot execute).
create table if not exists public.ai_proposals (
  id           uuid primary key default gen_random_uuid(),
  type         text not null,                 -- inventory_adjust | description_update | sale_create
  summary      text,
  params       jsonb not null,                -- the authoritative params; execute reads ONLY these
  status       text not null default 'pending',  -- pending | executed | rejected
  created_by   uuid references auth.users (id) on delete set null,
  executed_at  timestamptz,
  result       jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists ai_proposals_status_idx on public.ai_proposals (status);
alter table public.ai_proposals enable row level security;
drop policy if exists "ai_proposals staff" on public.ai_proposals;
create policy "ai_proposals staff" on public.ai_proposals for select using (public.is_staff());

-- 5) Email log (failed sends stay visible + retryable; nothing is silently lost).
create table if not exists public.email_log (
  id           uuid primary key default gen_random_uuid(),
  to_addr      text not null,
  subject      text,
  kind         text,                           -- order_confirmation | dispatch | review_request | aftercare | ...
  status       text not null default 'sent',   -- sent | failed
  error        text,
  ref          jsonb not null default '{}'::jsonb,   -- {aftercareId, journeyId, ...} for retry targeting
  provider_id  text,
  created_at   timestamptz not null default now()
);
create index if not exists email_log_status_idx on public.email_log (status);
alter table public.email_log enable row level security;
drop policy if exists "email_log staff" on public.email_log;
create policy "email_log staff" on public.email_log for select using (public.is_staff());

-- 6) Aftercare: opt-out + a one-off day-7 reminder sibling.
alter table public.aftercare add column if not exists opted_out boolean not null default false;
alter table public.aftercare add column if not exists responded_at timestamptz;

-- 7) Reviews: a photo URL (private storage path) for the photo→review→publish flow.
alter table public.reviews add column if not exists image_url text;

-- 8) Public bucket for review photos (testimonials are public by the customer's consent).
insert into storage.buckets (id, name, public) values ('bimz-reviews', 'bimz-reviews', true)
  on conflict (id) do update set public = true;

-- 9) Aftercare response token (links the check-in/reminder email to a response page).
alter table public.aftercare add column if not exists token uuid not null default gen_random_uuid();
create index if not exists aftercare_token_idx on public.aftercare (token);
