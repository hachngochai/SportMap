-- Remove fee from the public recruitment API. Internal legacy columns remain for history only.
drop function public.sportmap_create_game(uuid,text,text,timestamp,integer,text,integer,jsonb,text);
drop function public.sportmap_reschedule_game(text,integer,text,timestamp,integer);
create function public.sportmap_create_game(
  request_id uuid, target_sport_id text, target_venue_id text,
  local_start timestamp without time zone, slots integer, game_level text, game_choices jsonb default '{}', game_description text default ''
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
  clean_description text;
begin
  if actor is null then return 'forbidden'; end if;
  if request_id is null or local_start is null or not pg_catalog.isfinite(local_start)
    or slots is null or slots not between 1 and 100 or game_level is null or game_level not in ('all', 'beginner', 'intermediate') then
    return 'invalid';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sportmap:create-game:' || actor::text, 0));
  select host_user_id into existing_host from sportmap.games where id = new_id;
  if found then
    if existing_host = actor then return 'created'; end if;
    return 'invalid';
  end if;

  clean_description := btrim(replace(replace(coalesce(game_description, ''), chr(13) || chr(10), chr(10)), chr(13), chr(10)), ' ' || chr(10));
  if not sportmap.valid_game_description(clean_description) then return 'invalid_description'; end if;

  select c.time_zone into venue_zone
  from sportmap.venues v
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  join sportmap.venue_sports vs on vs.venue_id = v.id and vs.sport_id = target_sport_id
  where v.id = target_venue_id and v.is_public and country.game_creation_enabled;
  if not found then return 'invalid'; end if;

  select * into sport from sportmap.sports where id = target_sport_id;
  if not found or slots > sport.max_players then return 'invalid'; end if;

  if game_choices is null or jsonb_typeof(game_choices) <> 'object' or octet_length(game_choices::text) > 600 then
    return 'invalid';
  end if;
  if exists (
    select from jsonb_each(game_choices) selected(key, value)
    where not exists (
      select from jsonb_array_elements(sport.game_fields) f(field)
      cross join lateral jsonb_array_elements(f.field->'options') opt(option)
      where f.field->>'id' = selected.key and opt.option->'id' = selected.value
    )
  ) then return 'invalid'; end if;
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

  insert into sportmap.games (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, host_user_id, game_choices, description)
  values (new_id, sport.id, target_venue_id, 'Kèo ' || sport.name_vi, sport.name_en || ' game',
    starts, slots, game_level, 0, 'open', actor, game_choices, clean_description)
  on conflict (id) do nothing;
  if not found then return 'invalid'; end if;
  return 'created';
end
$$;
create or replace function public.sportmap_reschedule_game(
  target_game_id text, expected_revision integer, target_venue_id text,
  local_start timestamp without time zone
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
  if local_start is null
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
    and destination_city.country_code = country.code
  join sportmap.venue_sports vs on vs.venue_id = destination.id and vs.sport_id = game.sport_id
  where original.id = game.venue_id and country.reschedule_enabled;
  if not found then return 'invalid'; end if;

  starts := local_start at time zone venue_zone;
  if starts <= changed_at or starts > changed_at + interval '720 hours'
    or (starts at time zone venue_zone) <> local_start
  then return 'invalid'; end if;
  if game.venue_id = target_venue_id
    and date_trunc('minute', game.starts_at) = starts then return 'unchanged'; end if;

  insert into sportmap.game_schedule_history (game_id, revision, venue_id, starts_at, fee_minor, replaced_at)
    values (game.id, game.schedule_revision, game.venue_id, game.starts_at, game.fee_minor, changed_at);

  update sportmap.games set venue_id = target_venue_id, starts_at = starts,
    schedule_revision = schedule_revision + 1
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
revoke all on function public.sportmap_create_game(uuid,text,text,timestamp,integer,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.sportmap_create_game(uuid,text,text,timestamp,integer,text,jsonb,text) to authenticated;
revoke all on function public.sportmap_reschedule_game(text,integer,text,timestamp) from public,anon,authenticated;
grant execute on function public.sportmap_reschedule_game(text,integer,text,timestamp) to authenticated;

-- The organizer sees only eligible games, filtered before the result limit.
create function public.sportmap_intent_games(target_intent uuid)
returns table(game_id text,title text,starts_at timestamptz,time_zone text)
language sql stable security definer set search_path = '' as $$
  select g.id,g.title_vi,g.starts_at,c.time_zone
  from sportmap.play_intents i
  join sportmap.cities area on area.id=i.city_id
  join sportmap.games g on g.host_user_id=i.host_id and g.sport_id=i.sport_id
  join sportmap.venues v on v.id=g.venue_id and v.is_public
  join sportmap.cities c on c.id=v.city_id and c.country_code=area.country_code
  join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
  where i.id=target_intent and i.host_id=(select auth.uid()) and i.status='open' and i.expires_at>now()
    and g.status='open' and g.starts_at>now()
  order by g.starts_at,g.id limit 50
$$;
revoke all on function public.sportmap_intent_games(uuid) from public,anon,authenticated;
grant execute on function public.sportmap_intent_games(uuid) to authenticated;
