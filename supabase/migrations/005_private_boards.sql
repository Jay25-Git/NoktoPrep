-- NoktoPrep update: make every account private.
-- Each person can only see and change their own profile, tiles, ticks and goals.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.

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
