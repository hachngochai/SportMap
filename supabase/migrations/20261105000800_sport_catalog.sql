alter table sportmap.sports drop constraint sports_icon_check;
update sportmap.sports
set icon = case icon when 'football' then '⚽' when 'badminton' then '🏸' when 'pickleball' then '◈' end;
alter table sportmap.sports add constraint sports_icon_check check (
  length(icon) between 1 and 12 and icon !~ '[[:cntrl:]]'
);

insert into sportmap.sports (id, name_vi, name_en, icon, color, min_players, max_players, formats, skill_levels, sort_order)
values
  ('football', 'Bóng đá', 'Football', '⚽', 'green', 2, 22, '["5v5","7v7"]', '["beginner", "intermediate"]', 1),
  ('badminton', 'Cầu lông', 'Badminton', '🏸', 'orange', 2, 16, '["singles","doubles"]', '["beginner", "intermediate"]', 2),
  ('pickleball', 'Pickleball', 'Pickleball', '◈', 'blue', 2, 24, '["doubles","social"]', '["beginner", "intermediate"]', 3),
  ('basketball', 'Bóng rổ', 'Basketball', '🏀', 'orange', 2, 20, '["3v3","5v5"]', '["beginner", "intermediate"]', 4),
  ('tennis', 'Tennis', 'Tennis', '🎾', 'green', 2, 8, '["singles","doubles"]', '["beginner", "intermediate"]', 5),
  ('running', 'Chạy bộ', 'Running', '🏃', 'blue', 1, 40, '["group-run"]', '["beginner", "intermediate"]', 6),
  ('cycling', 'Đạp xe', 'Cycling', '🚲', 'blue', 1, 40, '["group-ride"]', '["beginner", "intermediate"]', 7),
  ('swimming', 'Bơi', 'Swimming', '🏊', 'blue', 1, 20, '["group-swim"]', '["beginner", "intermediate"]', 8)
on conflict (id) do nothing;

create table sportmap.venue_sports (
  venue_id text not null references sportmap.venues on delete cascade,
  sport_id text not null references sportmap.sports,
  primary key (venue_id, sport_id)
);
alter table sportmap.venue_sports enable row level security;
grant select on sportmap.venue_sports to sportmap_discovery_reader;
create policy discovery_read_venue_sports on sportmap.venue_sports
  for select to sportmap_discovery_reader using (
    exists (select from sportmap.venues v where v.id = venue_id and v.is_public)
  );

-- Preserve the sport/venue pairs already used by existing games.
insert into sportmap.venue_sports (venue_id, sport_id)
select distinct venue_id, sport_id from sportmap.games;

create or replace function public.sportmap_create_game(
  request_id uuid, target_sport_id text, target_venue_id text,
  local_start timestamp without time zone, slots integer, game_level text, fee integer
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  new_id text := 'game-' || request_id::text;
  existing_host uuid;
  venue_zone text;
  sport sportmap.sports%rowtype;
  starts timestamptz;
begin
  if actor is null then return 'forbidden'; end if;
  if request_id is null or local_start is null or not pg_catalog.isfinite(local_start)
    or slots is null or slots not between 1 and 100 or game_level is null or game_level not in ('all', 'beginner', 'intermediate')
    or fee is null or fee < 0 or fee > 10000000 then
    return 'invalid';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sportmap:create-game:' || actor::text, 0));
  select host_user_id into existing_host from sportmap.games where id = new_id;
  if found then
    if existing_host = actor then return 'created'; end if;
    return 'invalid';
  end if;

  select c.time_zone into venue_zone
  from sportmap.venues v
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  join sportmap.venue_sports vs on vs.venue_id = v.id and vs.sport_id = target_sport_id
  where v.id = target_venue_id and v.is_public and country.game_creation_enabled;
  if not found then return 'invalid'; end if;

  select * into sport from sportmap.sports where id = target_sport_id;
  if not found or slots > sport.max_players then return 'invalid'; end if;
  if local_start < pg_catalog.now()::timestamp - interval '2 days'
    or local_start > pg_catalog.now()::timestamp + interval '32 days' then
    return 'invalid';
  end if;

  starts := local_start at time zone venue_zone;
  if starts <= pg_catalog.now() or starts > pg_catalog.now() + interval '720 hours'
    or (starts at time zone venue_zone) <> local_start then
    return 'invalid';
  end if;
  if (select count(*) from sportmap.games
      where host_user_id = actor and status = 'open' and starts_at > pg_catalog.now()) >= 20 then
    return 'limit';
  end if;

  insert into sportmap.games (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, host_user_id)
  values (new_id, sport.id, target_venue_id, 'Kèo ' || sport.name_vi, sport.name_en || ' game',
    starts, slots, game_level, fee, 'open', actor)
  on conflict (id) do nothing;
  if not found then return 'invalid'; end if;
  return 'created';
end
$$;

create or replace function public.sportmap_reschedule_game(
  target_game_id text, expected_revision integer, target_venue_id text,
  local_start timestamp without time zone, fee integer
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  venue_zone text;
  starts timestamptz;
  changed_at timestamptz;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;

  changed_at := clock_timestamp();
  if game.status <> 'open' or game.starts_at <= changed_at then return 'unavailable'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  if fee is null or fee not between 0 and 10000000 or local_start is null
    or not isfinite(local_start)
    or local_start < (changed_at at time zone 'UTC') - interval '2 days'
    or local_start > (changed_at at time zone 'UTC') + interval '32 days'
  then return 'invalid'; end if;

  select destination_city.time_zone into venue_zone
  from sportmap.venues original
  join sportmap.cities original_city on original_city.id = original.city_id
  join sportmap.countries country on country.code = original_city.country_code
  join sportmap.venues destination on destination.id = target_venue_id and destination.is_public
  join sportmap.cities destination_city on destination_city.id = destination.city_id
    and destination_city.country_code = country.code and destination_city.currency = original_city.currency
  join sportmap.venue_sports vs on vs.venue_id = destination.id and vs.sport_id = game.sport_id
  where original.id = game.venue_id and country.reschedule_enabled;
  if not found then return 'invalid'; end if;

  starts := local_start at time zone venue_zone;
  if starts <= changed_at or starts > changed_at + interval '720 hours'
    or (starts at time zone venue_zone) <> local_start
  then return 'invalid'; end if;
  if game.venue_id = target_venue_id and game.fee_minor = fee
    and date_trunc('minute', game.starts_at) = starts then return 'unchanged'; end if;

  insert into sportmap.game_schedule_history (game_id, revision, venue_id, starts_at, fee_minor, replaced_at)
    values (game.id, game.schedule_revision, game.venue_id, game.starts_at, game.fee_minor, changed_at);

  update sportmap.games set venue_id = target_venue_id, starts_at = starts,
    fee_minor = fee, schedule_revision = schedule_revision + 1
    where id = game.id;

  update sportmap.participations
  set status = case when status in ('confirmed', 'needs_reconfirmation')
                    then 'needs_reconfirmation' else 'schedule_changed' end,
      offer_expires_at = case when status in ('confirmed', 'needs_reconfirmation')
                         then least(starts, changed_at + interval '24 hours') end
  where game_id = game.id and status in ('confirmed', 'needs_reconfirmation', 'pending', 'waitlisted', 'offered');
  return 'rescheduled';
end
$$;

drop function public.sportmap_editable_game(text);
create function public.sportmap_editable_game(target_game_id text)
returns table (title text, venue_id text, country_code text, currency text, local_start text, fee_minor integer, schedule_revision integer, sport_id text)
language sql stable security definer set search_path = ''
as $$
  select g.title_vi, v.id, c.country_code, c.currency,
    to_char(g.starts_at at time zone c.time_zone, 'YYYY-MM-DD"T"HH24:MI'), g.fee_minor, g.schedule_revision, g.sport_id
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  where g.id = target_game_id and g.host_user_id = (select auth.uid()) and country.reschedule_enabled
    and g.status = 'open' and g.starts_at > now()
$$;
revoke all on function public.sportmap_editable_game(text) from public, anon, authenticated;
grant execute on function public.sportmap_editable_game(text) to authenticated;
