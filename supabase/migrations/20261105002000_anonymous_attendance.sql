-- Keep agreed attendance useful after an organizer deletes their account.
-- The random grouping key has no account mapping after deletion.
create table sportmap.attendance_hosts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users on delete set null
);
alter table sportmap.attendance_hosts enable row level security;
alter table sportmap.games add column completed_by_key uuid references sportmap.attendance_hosts;

insert into sportmap.attendance_hosts (user_id)
select distinct host_user_id from sportmap.games where completed_at is not null and host_user_id is not null
on conflict do nothing;
update sportmap.games g set completed_by_key = h.id
from sportmap.attendance_hosts h where g.completed_at is not null and h.user_id = g.host_user_id;
with anonymous_games as materialized (
  select id,gen_random_uuid() as token from sportmap.games where completed_at is not null and completed_by_key is null
), inserted as (
  insert into sportmap.attendance_hosts (id) select token from anonymous_games returning id
)
update sportmap.games g set completed_by_key = a.token
from anonymous_games a join inserted i on i.id = a.token where g.id = a.id;

create or replace function sportmap.trust_summary(actor uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with agreed as (
    select distinct on (g.completed_by_key,(g.starts_at at time zone c.time_zone)::date)
      a.host_present,g.starts_at,g.id
    from sportmap.attendance a join sportmap.games g on g.id = a.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
    where a.player_id = actor and g.completed_at is not null and g.completed_by_key is not null
      and a.host_present is not null and a.host_present = a.player_present
    order by g.completed_by_key,(g.starts_at at time zone c.time_zone)::date,g.starts_at,g.id
  )
  select jsonb_build_object(
    'attended',count(*) filter (where host_present),
    'absent',count(*) filter (where not host_present),
    'score',case when count(*) >= 3 then round(100.0 * count(*) filter (where host_present) / count(*)) end
  ) from agreed
$$;
create or replace function public.sportmap_complete_game(target_game text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); game sportmap.games%rowtype; host_key uuid;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if game.completed_at is not null then return 'saved'; end if;
  if game.starts_at > now() or game.status not in ('open','closed')
    or not exists (select from sportmap.venues v join sportmap.cities c on c.id = v.city_id
      join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
      where v.id = game.venue_id and v.is_public) then return 'unavailable'; end if;
  insert into sportmap.attendance_hosts (user_id) values (actor)
  on conflict (user_id) do update set user_id = excluded.user_id returning id into host_key;
  update sportmap.games set completed_at = clock_timestamp(),completed_by_key = host_key,status = 'closed' where id = target_game;
  insert into sportmap.game_events (game_id,kind,schedule_revision)
  values (target_game,'GameCompleted',game.schedule_revision);
  insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
  select p.player_id,'attendance','/games/' || target_game || '/attendance','attendance:' || target_game
  from sportmap.participations p where p.game_id = target_game and p.status = 'confirmed'
  on conflict do nothing;
  return 'saved';
end
$$;
