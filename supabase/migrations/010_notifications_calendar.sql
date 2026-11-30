-- NoktoPrep update: push reminders + Google Calendar links.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.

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
