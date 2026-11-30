-- NoktoPrep update: per-user rate limits for the API (coding stats, calendar, exports, test pushes).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;
-- (no policies: only the function below touches this table)

create or replace function public.check_rate_limit(p_action text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  w timestamptz;
  n integer;
begin
  if uid is null then return false; end if;
  if p_window_seconds < 1 or p_window_seconds > 86400 or p_max < 1 then return false; end if;
  w := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits as r (key, window_start, count)
  values (uid::text || ':' || left(p_action, 40), w, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into n;
  -- Occasionally clear out old windows.
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return n <= p_max;
end;
$$;
revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.check_rate_limit(text, integer, integer) to authenticated;
