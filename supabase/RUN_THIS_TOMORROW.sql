-- ============================================================
-- NoktoPrep: ALL pending database updates (007 → 012) in one go.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe if some parts were already run before: every step checks first.
-- ============================================================

-- ------------------------------------------------------------
-- 007_security_hardening
-- ------------------------------------------------------------
-- NoktoPrep security hardening (from the security check on 30 Nov 2026).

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

-- ------------------------------------------------------------
-- 008_coding_profiles
-- ------------------------------------------------------------
-- NoktoPrep update: link GitHub, LeetCode and Codeforces usernames (public stats only).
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

-- ------------------------------------------------------------
-- 009_codechef
-- ------------------------------------------------------------
-- NoktoPrep update: link a CodeChef username (public profile stats).
alter table public.profiles add column if not exists codechef_handle text;
alter table public.profiles drop constraint if exists codechef_handle_format;
alter table public.profiles add constraint codechef_handle_format
  check (codechef_handle is null or codechef_handle ~ '^[A-Za-z0-9_]{3,30}$');

-- ------------------------------------------------------------
-- 010_notifications_calendar
-- ------------------------------------------------------------
-- NoktoPrep update: push reminders + Google Calendar links.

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

-- ------------------------------------------------------------
-- 011_signup_onboarding
-- ------------------------------------------------------------
-- NoktoPrep update: public sign-up + first-run setup.

-- Has this person finished the welcome setup? Existing accounts count as done.
alter table public.profiles add column if not exists onboarded boolean not null default false;
update public.profiles set onboarded = true where onboarded = false and created_at < now();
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

-- ------------------------------------------------------------
-- 012_rate_limits
-- ------------------------------------------------------------
-- NoktoPrep update: per-user rate limits for the API (coding stats, calendar, exports, test pushes).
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

select 'All NoktoPrep updates applied' as result;
