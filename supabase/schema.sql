-- NoktoPrep schema for a NEW project. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Already ran an older version? Run supabase/migrations/002_features.sql instead.

-- One profile per login. Created automatically when you add a user in Authentication -> Users.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Friend',
  color text not null default '#2f6df0',
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Daily things (tiles).
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  start_time time,
  end_time time,
  repeat_daily boolean not null default true,
  repeat_days smallint[] not null default '{0,1,2,3,4,5,6}'
    check (repeat_days <@ '{0,1,2,3,4,5,6}'::smallint[] and cardinality(repeat_days) > 0),
  day date,
  color smallint not null default 2 check (color between 0 and 5),
  note text not null default '',
  checklist jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint end_after_start check (start_time is null or end_time is null or end_time > start_time)
);

-- One row per item per day it was ticked off.
create table public.completions (
  item_id uuid not null references public.items (id) on delete cascade,
  day date not null,
  done_by uuid references public.profiles (id) on delete set null,
  primary key (item_id, day)
);

create index items_owner_idx on public.items (owner);
create index completions_day_idx on public.completions (day);

-- Row level security is on for every table. The policies at the end of this file
-- make each account private: people only see their own tiles, ticks and goals.
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.completions enable row level security;

create policy "users update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);



-- Live sync between your screens.
alter publication supabase_realtime add table public.items, public.completions, public.profiles;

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
  kind text not null default 'count' check (kind in ('count', 'tasks')),
  tasks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.goals enable row level security;

do $$
begin
  alter publication supabase_realtime add table public.goals;
exception when duplicate_object then null;
end $$;

-- ===== Private boards =====
-- profiles
drop policy if exists "signed in can read profiles" on public.profiles;
drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

-- items (tiles)
drop policy if exists "signed in can read items" on public.items;
drop policy if exists "signed in can add items" on public.items;
drop policy if exists "signed in can edit items" on public.items;
drop policy if exists "signed in can delete items" on public.items;
drop policy if exists "own items: read" on public.items;
drop policy if exists "own items: add" on public.items;
drop policy if exists "own items: edit" on public.items;
drop policy if exists "own items: delete" on public.items;
create policy "own items: read" on public.items
  for select to authenticated using (owner = (select auth.uid()));
create policy "own items: add" on public.items
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "own items: edit" on public.items
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "own items: delete" on public.items
  for delete to authenticated using (owner = (select auth.uid()));

-- completions (ticks) belong to whoever owns the tile
drop policy if exists "signed in can read completions" on public.completions;
drop policy if exists "signed in can tick" on public.completions;
drop policy if exists "signed in can untick" on public.completions;
drop policy if exists "own ticks: read" on public.completions;
drop policy if exists "own ticks: add" on public.completions;
drop policy if exists "own ticks: remove" on public.completions;
create policy "own ticks: read" on public.completions
  for select to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.owner = (select auth.uid())));
create policy "own ticks: add" on public.completions
  for insert to authenticated
  with check (exists (select 1 from public.items i where i.id = item_id and i.owner = (select auth.uid())));
create policy "own ticks: remove" on public.completions
  for delete to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.owner = (select auth.uid())));

-- goals
drop policy if exists "signed in can read goals" on public.goals;
drop policy if exists "signed in can add goals" on public.goals;
drop policy if exists "signed in can edit goals" on public.goals;
drop policy if exists "signed in can delete goals" on public.goals;
drop policy if exists "own goals: read" on public.goals;
drop policy if exists "own goals: add" on public.goals;
drop policy if exists "own goals: edit" on public.goals;
drop policy if exists "own goals: delete" on public.goals;
create policy "own goals: read" on public.goals
  for select to authenticated using (owner = (select auth.uid()));
create policy "own goals: add" on public.goals
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "own goals: edit" on public.goals
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "own goals: delete" on public.goals
  for delete to authenticated using (owner = (select auth.uid()));

-- ===== Profile photos =====

-- Storage bucket for photos (max 2 MB, images only). Files are served by URL;
-- each file name is random and lives under its owner's id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- People can only add, replace or delete files in their own folder: avatars/<their user id>/...
drop policy if exists "avatars: read own" on storage.objects;
drop policy if exists "avatars: upload own" on storage.objects;
drop policy if exists "avatars: update own" on storage.objects;
drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: read own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== Security hardening =====

-- 1. Profile photo link must point at your own file in this project's avatars bucket
--    (blocks javascript:, tracking pixels and links to other people's files).
alter table public.profiles drop constraint if exists avatar_url_is_own_file;
alter table public.profiles add constraint avatar_url_is_own_file check (
  avatar_url is null
  or avatar_url ~ ('^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/avatars/' || id::text || '/[A-Za-z0-9._-]+$')
);

-- 2. Colours must be a plain hex colour (they are used in CSS).
alter table public.profiles drop constraint if exists color_is_hex;
alter table public.profiles add constraint color_is_hex check (color ~ '^#[0-9a-fA-F]{6}$');
alter table public.profiles drop constraint if exists name_length;
alter table public.profiles add constraint name_length check (char_length(name) between 1 and 30);

-- 3. Size limits so no one can stuff huge text into the database.
alter table public.items drop constraint if exists note_length;
alter table public.items add constraint note_length check (char_length(note) <= 1000);
alter table public.items drop constraint if exists checklist_size;
alter table public.items add constraint checklist_size check (
  jsonb_typeof(checklist) = 'array' and jsonb_array_length(checklist) <= 100 and pg_column_size(checklist) <= 20000
);
alter table public.goals drop constraint if exists note_length;
alter table public.goals add constraint note_length check (char_length(note) <= 1000);
alter table public.goals drop constraint if exists tasks_size;
alter table public.goals add constraint tasks_size check (
  jsonb_typeof(tasks) = 'array' and jsonb_array_length(tasks) <= 200 and pg_column_size(tasks) <= 40000
);

-- 4. A tick always records the real person who ticked it.
drop policy if exists "own ticks: add" on public.completions;
create policy "own ticks: add" on public.completions for insert to authenticated
  with check (
    done_by = (select auth.uid())
    and exists (select 1 from public.items i where i.id = item_id and i.owner = (select auth.uid()))
  );

-- 5. The sign-up helper only runs from the auth trigger, never from the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ===== Coding profiles =====
alter table public.profiles add column if not exists github_username text;
alter table public.profiles add column if not exists leetcode_username text;
alter table public.profiles add column if not exists codeforces_handle text;

-- Only plain usernames are allowed (these are put into URLs by the server).
alter table public.profiles drop constraint if exists github_username_format;
alter table public.profiles add constraint github_username_format
  check (github_username is null or github_username ~ '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$');
alter table public.profiles drop constraint if exists leetcode_username_format;
alter table public.profiles add constraint leetcode_username_format
  check (leetcode_username is null or leetcode_username ~ '^[A-Za-z0-9_-]{1,40}$');
alter table public.profiles drop constraint if exists codeforces_handle_format;
alter table public.profiles add constraint codeforces_handle_format
  check (codeforces_handle is null or codeforces_handle ~ '^[A-Za-z0-9_.-]{3,24}$');

-- ===== CodeChef =====
alter table public.profiles add column if not exists codechef_handle text;
alter table public.profiles drop constraint if exists codechef_handle_format;
alter table public.profiles add constraint codechef_handle_format
  check (codechef_handle is null or codechef_handle ~ '^[A-Za-z0-9_]{3,30}$');

-- ===== Notifications + calendar =====

-- Per-tile reminder: minutes before start (0 = at start, null = off). Default 10 minutes.
alter table public.items add column if not exists remind_minutes smallint default 10;
alter table public.items drop constraint if exists remind_minutes_range;
alter table public.items add constraint remind_minutes_range check (remind_minutes is null or remind_minutes between 0 and 180);

-- Profile settings: your timezone, the evening check-in, and calendar links.
alter table public.profiles add column if not exists tz text not null default 'Asia/Kolkata';
alter table public.profiles add column if not exists evening_checkin boolean not null default false;
alter table public.profiles add column if not exists evening_time time not null default '21:00';
alter table public.profiles add column if not exists calendar_token uuid not null default gen_random_uuid();
alter table public.profiles add column if not exists google_ics_url text;
alter table public.profiles drop constraint if exists tz_format;
alter table public.profiles add constraint tz_format check (tz ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$' and char_length(tz) <= 64);
-- Only Google's own "secret address in iCal format" is accepted (the server fetches it).
alter table public.profiles drop constraint if exists google_ics_url_format;
alter table public.profiles add constraint google_ics_url_format check (
  google_ics_url is null
  or google_ics_url ~ '^https://calendar\.google\.com/calendar/ical/[A-Za-z0-9%._@-]+/[A-Za-z0-9_-]+/basic\.ics$'
);
create unique index if not exists profiles_calendar_token_idx on public.profiles (calendar_token);

-- Your devices that get notifications (one row per browser/phone).
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  device text not null default '' check (char_length(device) <= 80),
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "own devices: read" on public.push_subscriptions;
drop policy if exists "own devices: add" on public.push_subscriptions;
drop policy if exists "own devices: remove" on public.push_subscriptions;
create policy "own devices: read" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "own devices: add" on public.push_subscriptions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own devices: remove" on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));

-- What was already sent, so nothing is sent twice. Only the server (service role) touches this.
create table if not exists public.notification_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  ref text not null,
  day date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, ref, day)
);
alter table public.notification_log enable row level security;
-- (no policies: signed-in users can't read or write it)

-- ===== Sign-up + onboarding =====

-- Has this person finished the welcome setup? Existing accounts count as done.
alter table public.profiles add column if not exists onboarded boolean not null default false;
alter table public.profiles alter column color set default '#7a1430';

-- New accounts: take the name from sign-up (or Google's full name), else the email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(new.email, '@', 1)
    ), 30)
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ===== Rate limits =====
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
