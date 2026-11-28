insert into sportmap.sports
  (id, name_vi, name_en, icon, color, min_players, max_players, formats, skill_levels, sort_order, game_fields)
values
  ('billiards', 'Bi-a', 'Billiards', '🎱', 'green', 2, 8,
    '["pool-8","pool-9","carom-free","carom-3"]', '["beginner","intermediate"]', 9, '[{"id":"format","label":{"vi":"Thể thức","en":"Format"},"options":[{"id":"pool-8","label":{"vi":"Pool 8 bi","en":"8-ball pool"}},{"id":"pool-9","label":{"vi":"Pool 9 bi","en":"9-ball pool"}},{"id":"carom-free","label":{"vi":"Carom tự do","en":"Straight rail carom"}},{"id":"carom-3","label":{"vi":"Carom 3 băng","en":"Three-cushion carom"}}]},{"id":"style","label":{"vi":"Mục đích","en":"Session style"},"options":[{"id":"social","label":{"vi":"Giao lưu","en":"Social"}},{"id":"practice","label":{"vi":"Tập kỹ thuật","en":"Practice"}}]}]')
on conflict (id) do nothing;

create function sportmap.valid_game_description(description text)
returns boolean
language sql immutable set search_path = ''
as $$
  select char_length(description) <= 500
    and replace(description, chr(10), '') !~ '[[:cntrl:]]'
    and description !~* '(@|[[:alnum:]]://|www[.]|(^|[^[:alnum:]])(zalo|facebook|telegram|whatsapp)([^[:alnum:]]|$)|[[:alnum:]-]+[.](com|net|org|vn|me|io|link)([^[:alnum:]]|$))'
    and description !~ '(^|[^[:digit:]])([+]?84|0)([ .()/-]*[0-9]){8,10}([^[:digit:]]|$)'
$$;

alter table sportmap.games add column description text not null default ''
  check (sportmap.valid_game_description(description));
revoke all on function sportmap.valid_game_description(text) from public, anon, authenticated;

create function public.sportmap_is_game_host(target_game_id text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from sportmap.games
    where id = target_game_id and host_user_id = (select auth.uid())
  )
$$;
revoke all on function public.sportmap_is_game_host(text) from public, anon, authenticated;
grant execute on function public.sportmap_is_game_host(text) to authenticated;

drop function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer, jsonb);
drop function sportmap.public_game(text);

create function public.sportmap_create_game(
  request_id uuid, target_sport_id text, target_venue_id text,
  local_start timestamp without time zone, slots integer, game_level text, fee integer default 0, game_choices jsonb default '{}', game_description text default ''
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

create function sportmap.public_game(target_game_id text)
returns table (
  title text, venue text, city text, time_zone text, starts_at timestamptz,
  open_slots integer, level text, state text,
  accepts_requests boolean, cancellation_reason text, schedule_revision integer, choices jsonb, description text
)
language sql stable security definer set search_path = ''
as $$
  select g.title_vi, v.name, c.name_vi, c.time_zone, g.starts_at,
    case when g.status = 'open' and g.starts_at > now() then g.open_slots else 0 end,
    g.level,
    case
      when g.status = 'cancelled' then 'cancelled'
      when g.starts_at <= now() then 'started'
      when g.status = 'closed' then 'closed'
      when g.open_slots = 0 then 'full'
      else 'open'
    end,
    g.accepts_requests and (g.open_slots > 0 or sportmap.waitlist_enabled(g.venue_id) is true), g.cancellation_reason, g.schedule_revision, sportmap.game_choice_labels(s.game_fields, g.game_choices), g.description
  from sportmap.games g
  join sportmap.sports s on s.id = g.sport_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where g.id = target_game_id and g.status in ('open', 'closed', 'cancelled') and v.is_public
$$;

revoke all on function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer, jsonb, text) from public, anon, authenticated;
grant execute on function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer, jsonb, text) to authenticated;
revoke all on function sportmap.public_game(text) from public, anon, authenticated;
grant execute on function sportmap.public_game(text) to sportmap_discovery_reader;
