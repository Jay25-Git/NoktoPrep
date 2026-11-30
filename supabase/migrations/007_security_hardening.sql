-- NoktoPrep security hardening (from the security check on 30 Nov 2026).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.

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
