-- Catalog audit workspace (from the WhatsApp product audit). Stores the 86
-- review entries and tracks the reversible action taken on each. No product is
-- changed by this migration — actions are applied one at a time from the admin.

create table if not exists public.catalog_audit (
  id                  text primary key,              -- R01, U01, Q01, H01, K01...
  status              text not null,                 -- Remove | Update | Uncertain | Keep (audit's own call)
  grp                 text,
  product             text,
  instruction         text,
  hold                text,                           -- '' or the reason this entry is on hold
  current_evidence    text,
  candidates          jsonb not null default '[]'::jsonb,  -- [{name,url}]
  refs                jsonb not null default '[]'::jsonb,  -- ["<shopify_product_id>", ...]
  source              text,
  resolution          text not null default 'pending',    -- pending | unpublished | republished | updated | kept | skipped
  applied_product_id  text,                           -- which Shopify product id the action hit
  note                text,
  resolved_at         timestamptz,
  resolved_by         uuid references auth.users (id) on delete set null,
  created_at          timestamptz not null default now()
);
create index if not exists catalog_audit_status_idx on public.catalog_audit (status);
create index if not exists catalog_audit_resolution_idx on public.catalog_audit (resolution);

alter table public.catalog_audit enable row level security;
drop policy if exists "catalog_audit staff" on public.catalog_audit;
create policy "catalog_audit staff" on public.catalog_audit for select using (public.is_staff());
-- Writes go through the service-role admin route only.
