-- Optional: switch both people's colours to the burgundy palette.
-- Oldest account gets wine, the next gets gold. You can also change your own colour in the app (Edit profile).
with ranked as (select id, row_number() over (order by created_at) as n from public.profiles)
update public.profiles p
set color = case r.n when 1 then '#7a1430' when 2 then '#b08d57' else '#8e5a7a' end
from ranked r
where p.id = r.id;
