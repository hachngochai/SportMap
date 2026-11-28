alter table sportmap.countries
  add column game_creation_enabled boolean not null default false;

create index games_host_open_starts_idx on sportmap.games (host_user_id, starts_at)
  where status = 'open';

create function public.sportmap_create_game(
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

revoke all on function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer) from public, anon, authenticated;
grant execute on function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer) to authenticated;
