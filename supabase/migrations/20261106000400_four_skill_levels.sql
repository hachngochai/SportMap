-- Existing beginner/intermediate values retain their original meaning. No backfill.
update sportmap.sports set skill_levels='["beginner","intermediate","advanced","competitive"]'::jsonb
where id in ('football','badminton','pickleball','basketball','tennis','running','cycling','swimming','billiards');
alter table sportmap.games drop constraint games_level_check;
alter table sportmap.games add constraint games_level_check check(level in ('all','beginner','intermediate','advanced','competitive'));
create or replace function public.sportmap_create_game(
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
    or slots is null or slots not between 1 and 100 or game_level is null  then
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
  if not found or slots > sport.max_players or (game_level <> 'all' and not (sport.skill_levels ? game_level)) then return 'invalid'; end if;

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
