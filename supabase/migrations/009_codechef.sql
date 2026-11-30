-- NoktoPrep update: link a CodeChef username (public profile stats).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
alter table public.profiles add column if not exists codechef_handle text;
alter table public.profiles drop constraint if exists codechef_handle_format;
alter table public.profiles add constraint codechef_handle_format
  check (codechef_handle is null or codechef_handle ~ '^[A-Za-z0-9_]{3,30}$');
