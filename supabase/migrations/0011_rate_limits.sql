-- Shared rate-limit counter for public API routes (2026-12-09).
-- Cloudflare spreads one visitor's requests across many isolates, so an
-- in-memory count can't see a burst; this fixed-window counter is shared by all.
-- Server only: no client policies, and only the service role may call the function.

create table if not exists public.rate_limit_hits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;

-- Counts one hit and returns true while the caller is within the limit.
create or replace function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer default 60)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.rate_limit_hits as r (key, window_start, count)
  values (left(p_key, 200), w, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into n;

  -- Occasional tidy-up of old windows.
  if random() < 0.02 then
    delete from public.rate_limit_hits where window_start < now() - interval '1 hour';
  end if;

  return n <= p_limit;
end;
$$;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
