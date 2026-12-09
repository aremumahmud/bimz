-- Security fix (2026-12-09): clients could change their own profile `role`
-- (→ admin) and write staff-controlled booking fields, because the "self"
-- policies allowed ALL operations on every column. The browser only needs to:
--   • profiles: read its row and save id/data/email/full_name/updated_at
--   • bookings: read its own rows (every booking write goes through the server)

-- ── profiles: column-level write grants (role can no longer be written by clients)
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, data, email, full_name, updated_at) on public.profiles to authenticated;
grant update (id, data, email, full_name, updated_at) on public.profiles to authenticated;

-- Belt and braces: only the service role (server) may set or change a role.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security invoker            -- must run as the caller so current_user is the real role
set search_path = public
as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin', 'supabase_auth_admin') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role is distinct from 'customer' then new.role := 'customer'; end if;
    -- The account email always comes from the verified sign-in record.
    new.email := coalesce(auth.email(), new.email);
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role then new.role := old.role; end if;
    if new.email is distinct from old.email then new.email := old.email; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before insert or update on public.profiles
  for each row execute function public.protect_profile_role();

-- ── bookings: clients can read their own, nothing else
drop policy if exists "bookings self" on public.bookings;
create policy "bookings self read" on public.bookings
  for select using (auth.uid() = user_id);
revoke insert, update, delete on public.bookings from anon, authenticated;

-- ── reviews: the public no longer reads review rows (they held each review's
--    private edit token). The home page reads reviews server-side.
drop policy if exists "reviews public read" on public.reviews;
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'reviews' and cmd = 'SELECT' and qual ilike '%published%' loop
    execute format('drop policy %I on public.reviews', p.policyname);
  end loop;
end $$;

-- ── order matching: look up a user by their verified sign-in email (server only)
create or replace function public.user_id_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = public, auth
stable
as $$
  select u.id from auth.users u
  where lower(u.email) = lower(p_email) and u.email_confirmed_at is not null
  limit 1;
$$;
revoke all on function public.user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.user_id_by_email(text) to service_role;

-- After applying, check nobody promoted themselves:
--   select id, email, role from public.profiles where role <> 'customer';
