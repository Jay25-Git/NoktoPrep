-- NoktoPrep update: repeat on chosen weekdays (0 = Mon ... 6 = Sun).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
alter table public.items
  add column if not exists repeat_days smallint[] not null default '{0,1,2,3,4,5,6}';

alter table public.items drop constraint if exists repeat_days_valid;
alter table public.items
  add constraint repeat_days_valid
  check (repeat_days <@ '{0,1,2,3,4,5,6}'::smallint[] and cardinality(repeat_days) > 0);

-- Goals: something with a target number, e.g. "Merge 8 PRs" (0 / 8).
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  target integer not null default 1 check (target between 1 and 100000),
  progress integer not null default 0 check (progress >= 0),
  unit text not null default '' check (char_length(unit) <= 20),
  deadline date,
  color smallint not null default 2 check (color between 0 and 5),
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.goals enable row level security;
drop policy if exists "signed in can read goals" on public.goals;
drop policy if exists "signed in can add goals" on public.goals;
drop policy if exists "signed in can edit goals" on public.goals;
drop policy if exists "signed in can delete goals" on public.goals;
create policy "signed in can read goals" on public.goals for select to authenticated using (true);
create policy "signed in can add goals" on public.goals for insert to authenticated with check (true);
create policy "signed in can edit goals" on public.goals for update to authenticated using (true) with check (true);
create policy "signed in can delete goals" on public.goals for delete to authenticated using (true);

do $$
begin
  alter publication supabase_realtime add table public.goals;
exception when duplicate_object then null;
end $$;
