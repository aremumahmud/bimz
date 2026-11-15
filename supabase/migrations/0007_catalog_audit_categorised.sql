-- Consolidated categorised audit (2026-11-13): add the category designation and a
-- medical flag to each audit entry, and widen the status/resolution vocabulary so
-- the topper batch, topper removals and evening addendum rows can be staged too.
-- Additive only — no existing row is changed, no product is touched.

alter table public.catalog_audit add column if not exists category text;          -- fashion | medical | topper | unconfirmed | medical+fashion
alter table public.catalog_audit add column if not exists medical  boolean not null default false;
alter table public.catalog_audit add column if not exists category_basis text;
alter table public.catalog_audit add column if not exists audit_version text;      -- which audit doc staged this row

create index if not exists catalog_audit_category_idx on public.catalog_audit (category);
create index if not exists catalog_audit_medical_idx  on public.catalog_audit (medical);
