alter table sportmap.sports add column game_fields jsonb not null default '[]'
  check (jsonb_typeof(game_fields) = 'array');

update sportmap.sports set game_fields = '[{"id":"format","label":{"vi":"Thể thức","en":"Format"},"options":[{"id":"5v5","label":{"vi":"Sân 5","en":"Five-a-side"}},{"id":"7v7","label":{"vi":"Sân 7","en":"Seven-a-side"}},{"id":"11v11","label":{"vi":"Sân 11","en":"Eleven-a-side"}}]},{"id":"position","label":{"vi":"Vị trí cần tuyển","en":"Position needed"},"options":[{"id":"any","label":{"vi":"Vị trí linh hoạt","en":"Any position"}},{"id":"goalkeeper","label":{"vi":"Thủ môn","en":"Goalkeeper"}},{"id":"outfield","label":{"vi":"Cầu thủ sân","en":"Outfield player"}}]}]' where id = 'football';
update sportmap.sports set game_fields = '[{"id":"format","label":{"vi":"Thể thức","en":"Format"},"options":[{"id":"singles","label":{"vi":"Đánh đơn","en":"Singles"}},{"id":"doubles","label":{"vi":"Đánh đôi","en":"Doubles"}}]},{"id":"style","label":{"vi":"Mục đích","en":"Session style"},"options":[{"id":"social","label":{"vi":"Giao lưu","en":"Social"}},{"id":"practice","label":{"vi":"Tập kỹ thuật","en":"Practice"}}]}]' where id = 'badminton';
update sportmap.sports set game_fields = '[{"id":"format","label":{"vi":"Thể thức","en":"Format"},"options":[{"id":"doubles","label":{"vi":"Đôi cố định","en":"Fixed doubles"}},{"id":"rotation","label":{"vi":"Social đổi cặp","en":"Social rotation"}},{"id":"practice","label":{"vi":"Tập kỹ thuật","en":"Practice"}}]}]' where id = 'pickleball';
update sportmap.sports set game_fields = '[{"id":"format","label":{"vi":"Thể thức","en":"Format"},"options":[{"id":"3v3","label":{"vi":"3 đấu 3","en":"3-on-3"}},{"id":"5v5","label":{"vi":"5 đấu 5","en":"5-on-5"}}]},{"id":"position","label":{"vi":"Vị trí cần tuyển","en":"Position needed"},"options":[{"id":"any","label":{"vi":"Vị trí linh hoạt","en":"Any position"}},{"id":"guard","label":{"vi":"Hậu vệ","en":"Guard"}},{"id":"forward","label":{"vi":"Tiền phong","en":"Forward"}},{"id":"center","label":{"vi":"Trung phong","en":"Center"}}]}]' where id = 'basketball';
update sportmap.sports set game_fields = '[{"id":"format","label":{"vi":"Thể thức","en":"Format"},"options":[{"id":"singles","label":{"vi":"Đánh đơn","en":"Singles"}},{"id":"doubles","label":{"vi":"Đánh đôi","en":"Doubles"}},{"id":"rally","label":{"vi":"Tập đánh qua lại","en":"Rally practice"}}]}]' where id = 'tennis';
update sportmap.sports set game_fields = '[{"id":"distance","label":{"vi":"Cự ly dự kiến","en":"Planned distance"},"options":[{"id":"short","label":{"vi":"Dưới 5 km","en":"Under 5 km"}},{"id":"medium","label":{"vi":"5–10 km","en":"5–10 km"}},{"id":"long","label":{"vi":"Trên 10 km","en":"Over 10 km"}}]},{"id":"pace","label":{"vi":"Nhịp chạy","en":"Pace"},"options":[{"id":"easy","label":{"vi":"Thư thả, có thể trò chuyện","en":"Easy conversational pace"}},{"id":"steady","label":{"vi":"Chạy đều","en":"Steady run"}},{"id":"fast","label":{"vi":"Tập tốc độ","en":"Speed session"}}]}]' where id = 'running';
update sportmap.sports set game_fields = '[{"id":"distance","label":{"vi":"Cự ly dự kiến","en":"Planned distance"},"options":[{"id":"short","label":{"vi":"Dưới 20 km","en":"Under 20 km"}},{"id":"medium","label":{"vi":"20–50 km","en":"20–50 km"}},{"id":"long","label":{"vi":"Trên 50 km","en":"Over 50 km"}}]},{"id":"style","label":{"vi":"Kiểu đạp","en":"Ride style"},"options":[{"id":"social","label":{"vi":"Dạo phố, đi cùng nhóm","en":"Social group ride"}},{"id":"training","label":{"vi":"Tập sức bền","en":"Endurance ride"}}]}]' where id = 'cycling';
update sportmap.sports set game_fields = '[{"id":"style","label":{"vi":"Nội dung buổi bơi","en":"Session focus"},"options":[{"id":"easy","label":{"vi":"Bơi thư giãn","en":"Easy swim"}},{"id":"technique","label":{"vi":"Tập kỹ thuật","en":"Technique practice"}},{"id":"endurance","label":{"vi":"Bơi sức bền","en":"Endurance swim"}}]}]' where id = 'swimming';

alter table sportmap.games add column game_choices jsonb not null default '{}'
  check (jsonb_typeof(game_choices) = 'object');

create function sportmap.game_choice_labels(fields jsonb, choices jsonb)
returns jsonb
language sql immutable set search_path = ''
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', f.field->>'id', 'label', f.field->'label', 'value', opt.option->'label')
    order by f.ordinality
  ), '[]'::jsonb)
  from jsonb_array_elements(fields) with ordinality as f(field, ordinality)
  cross join lateral jsonb_array_elements(f.field->'options') opt(option)
  where opt.option->>'id' = choices->>(f.field->>'id')
$$;
revoke all on function sportmap.game_choice_labels(jsonb, jsonb) from public, anon, authenticated;
grant execute on function sportmap.game_choice_labels(jsonb, jsonb) to sportmap_discovery_reader;
grant select (game_choices) on sportmap.games to sportmap_discovery_reader;
revoke select (fee_minor) on sportmap.games from sportmap_discovery_reader;

drop function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer);
drop function sportmap.public_game(text);
drop function public.sportmap_my_slots();
drop function public.sportmap_editable_game(text);

create function public.sportmap_create_game(
  request_id uuid, target_sport_id text, target_venue_id text,
  local_start timestamp without time zone, slots integer, game_level text, fee integer default 0, game_choices jsonb default '{}'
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
    or slots is null or slots not between 1 and 100 or game_level is null or game_level not in ('all', 'beginner', 'intermediate') then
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

  insert into sportmap.games (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, host_user_id, game_choices)
  values (new_id, sport.id, target_venue_id, 'Kèo ' || sport.name_vi, sport.name_en || ' game',
    starts, slots, game_level, 0, 'open', actor, game_choices)
  on conflict (id) do nothing;
  if not found then return 'invalid'; end if;
  return 'created';
end
$$;

create or replace function public.sportmap_reschedule_game(
  target_game_id text, expected_revision integer, target_venue_id text,
  local_start timestamp without time zone, fee integer default 0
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

create function sportmap.public_game(target_game_id text)
returns table (
  title text, venue text, city text, time_zone text, starts_at timestamptz,
  open_slots integer, level text, state text,
  accepts_requests boolean, cancellation_reason text, schedule_revision integer, choices jsonb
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
    g.accepts_requests and (g.open_slots > 0 or sportmap.waitlist_enabled(g.venue_id) is true), g.cancellation_reason, g.schedule_revision, sportmap.game_choice_labels(s.game_fields, g.game_choices)
  from sportmap.games g
  join sportmap.sports s on s.id = g.sport_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where g.id = target_game_id and g.status in ('open', 'closed', 'cancelled') and v.is_public
$$;

create function public.sportmap_my_slots()
returns table (game_id text, title text, starts_at timestamptz, status text, schedule_revision integer, venue text, time_zone text, reconfirm_by timestamptz)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at,
    case
      when g.status = 'cancelled' and p.status in ('pending', 'confirmed', 'waitlisted', 'offered', 'expired', 'needs_reconfirmation', 'schedule_changed') then 'cancelled'
      when p.status = 'waitlisted' and g.starts_at <= now() then 'expired'
      when p.status in ('offered', 'needs_reconfirmation') and p.offer_expires_at <= now() then 'expired'
      else p.status
    end, g.schedule_revision, case when v.is_public then v.name end, c.time_zone,
    case when p.status = 'needs_reconfirmation' then p.offer_expires_at end
  from sportmap.participations p join sportmap.games g on g.id = p.game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where p.player_id = (select auth.uid())
  order by (g.starts_at > now() and p.status in ('offered', 'waitlisted', 'confirmed', 'pending', 'needs_reconfirmation', 'schedule_changed')) desc, g.starts_at desc, g.id
  limit 50
$$;

create function public.sportmap_editable_game(target_game_id text)
returns table (title text, venue_id text, country_code text, local_start text, schedule_revision integer, sport_id text)
language sql stable security definer set search_path = ''
as $$
  select g.title_vi, v.id, c.country_code,
    to_char(g.starts_at at time zone c.time_zone, 'YYYY-MM-DD"T"HH24:MI'), g.schedule_revision, g.sport_id
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  where g.id = target_game_id and g.host_user_id = (select auth.uid()) and country.reschedule_enabled
    and g.status = 'open' and g.starts_at > now()
$$;

revoke all on function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.sportmap_create_game(uuid, text, text, timestamp, integer, text, integer, jsonb) to authenticated;
revoke all on function sportmap.public_game(text) from public, anon, authenticated;
grant execute on function sportmap.public_game(text) to sportmap_discovery_reader;
revoke all on function public.sportmap_my_slots() from public, anon, authenticated;
grant execute on function public.sportmap_my_slots() to authenticated;
revoke all on function public.sportmap_editable_game(text) from public, anon, authenticated;
grant execute on function public.sportmap_editable_game(text) to authenticated;
