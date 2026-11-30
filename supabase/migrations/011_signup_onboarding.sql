-- NoktoPrep update: public sign-up + first-run setup.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.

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
