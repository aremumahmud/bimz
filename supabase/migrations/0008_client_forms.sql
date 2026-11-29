-- Digital versions of the Bimz Hair paper forms.
--  • consents.signature  — drawn signature image (PNG data URL) for client consents
--    (photo/media authorization, cranial prosthesis service consent).
--  • form_submissions     — staff-completed clinical records that aren't append-only
--    consents: the Medical History & Hair-Loss Assessment and the Custom Wig Order
--    & Measurement form. Each row is one completed form, tied to a client/booking,
--    with the structured answers in `data` and up to two drawn signatures.

alter table public.consents add column if not exists signature text; -- PNG data URL, optional

create table if not exists public.form_submissions (
  id                   uuid primary key default gen_random_uuid(),
  type                 text not null,                 -- medical_assessment | wig_order
  client_user_id       uuid references auth.users (id) on delete set null,  -- the client, if known
  booking_id           uuid references public.bookings (id) on delete set null,
  client_name          text,                          -- free-text client name (clients aren't always accounts)
  data                 jsonb not null default '{}'::jsonb,   -- the form's structured answers
  client_signature     text,                          -- drawn signature (PNG data URL)
  specialist_signature text,                          -- drawn signature (PNG data URL)
  created_by           uuid references auth.users (id) on delete set null,   -- staff who recorded it
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists form_submissions_type_idx    on public.form_submissions (type);
create index if not exists form_submissions_client_idx   on public.form_submissions (client_user_id);
create index if not exists form_submissions_created_idx  on public.form_submissions (created_at desc);

alter table public.form_submissions enable row level security;
-- Clinical records are staff-only; all writes go through the service-role admin route.
drop policy if exists "form_submissions staff read" on public.form_submissions;
create policy "form_submissions staff read" on public.form_submissions for select using (public.is_staff());
