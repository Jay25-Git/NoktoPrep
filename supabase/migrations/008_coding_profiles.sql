-- NoktoPrep update: link GitHub, LeetCode and Codeforces usernames (public stats only).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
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
