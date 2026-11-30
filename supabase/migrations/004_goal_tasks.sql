-- NoktoPrep update: goals can hold their own task list (e.g. GSoC -> pick org, first PR, proposal...).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
alter table public.goals add column if not exists kind text not null default 'count';
alter table public.goals drop constraint if exists goals_kind_valid;
alter table public.goals add constraint goals_kind_valid check (kind in ('count', 'tasks'));
alter table public.goals add column if not exists tasks jsonb not null default '[]'::jsonb;
