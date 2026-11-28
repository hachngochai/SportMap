-- A location is a real point and address. Catalog places are reusable; host-provided
-- places belong to one game and can never acquire a catalog sport association.
alter table sportmap.countries add column session_locations_enabled boolean not null default false;

alter table sportmap.venues
  add column session_kind text,
  add column session_game_id text references sportmap.games(id) on delete cascade deferrable initially deferred,
  add constraint venue_session_scope check (
    (session_kind is null and session_game_id is null)
    or (session_kind is not null and session_kind in ('meeting', 'facility') and session_game_id is not null)
  );
create index venues_session_game_idx on sportmap.venues(session_game_id) where session_game_id is not null;

alter policy discovery_read_venues on sportmap.venues using (is_public and session_kind is null);

alter table sportmap.venue_proposals alter column source_url drop not null;
alter table sportmap.venue_proposals
  add column session_venue_id text references sportmap.venues(id) on delete set null,
  add column origin text not null default 'manual' check (origin in ('manual', 'session')),
  add constraint venue_proposal_origin check (origin = 'session' or (source_url is not null and session_venue_id is null));
create unique index venue_proposal_session_venue on sportmap.venue_proposals(session_venue_id) where session_venue_id is not null;

create function sportmap.session_location_capability(country_code text) returns integer
language sql stable security definer set search_path = '' as $$
  select case when session_locations_enabled then 1 else 0 end
  from sportmap.countries where code = country_code
$$;
revoke all on function sportmap.session_location_capability(text) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function sportmap.session_location_capability(text) to sportmap_discovery_reader;

create function sportmap.check_session_place_scope() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'games' then
    if exists (select from sportmap.venues v where v.id = new.venue_id
      and v.session_game_id is not null and v.session_game_id <> new.id)
    then raise check_violation using message = 'session_location_scope'; end if;
  elsif exists (select from sportmap.venues v where v.id = new.venue_id and v.session_kind is not null) then
    raise check_violation using message = 'session_location_is_not_catalog';
  end if;
  return new;
end
$$;
revoke all on function sportmap.check_session_place_scope() from public, anon, authenticated, sportmap_discovery_reader;
create trigger game_session_place_scope before insert or update of venue_id on sportmap.games
for each row execute function sportmap.check_session_place_scope();
create trigger venue_sport_catalog_only before insert or update of venue_id on sportmap.venue_sports
for each row execute function sportmap.check_session_place_scope();

-- This view is only for game search. Game geography uses the same physical point as detail.
-- Only locations of upcoming public games can be joined by the discovery reader.
create view sportmap.discovery_game_locations with (security_barrier = true) as
  select v.id, v.city_id, v.name, v.area, v.point, v.is_public, v.session_kind
  from sportmap.venues v
  where v.is_public and (v.session_kind is null or exists (
    select from sportmap.games g
    where g.id = v.session_game_id and g.venue_id = v.id and g.status = 'open'
      and g.starts_at >= statement_timestamp() and g.starts_at < statement_timestamp() + interval '30 days'
  ));
revoke all on sportmap.discovery_game_locations from public, anon, authenticated, sportmap_discovery_reader;
grant select on sportmap.discovery_game_locations to sportmap_discovery_reader;

alter policy discovery_read_games on sportmap.games using (
  status = 'open' and open_slots > 0 and starts_at >= now()
  and exists (select from sportmap.discovery_game_locations loc where loc.id = venue_id)
);

create function sportmap.game_place_supports(target_place text, target_sport text, target_game text) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select from sportmap.venues v where v.id = target_place and v.is_public and (
      (v.session_kind is null and exists (
        select from sportmap.venue_sports vs where vs.venue_id = target_place and vs.sport_id = target_sport
      )) or (v.session_game_id = target_game and exists (
        select from sportmap.cities c join sportmap.countries co on co.code = c.country_code
        where c.id = v.city_id and co.session_locations_enabled
      ) and (
        (v.session_kind = 'meeting' and target_sport in ('running', 'cycling'))
        or (v.session_kind = 'facility' and target_sport not in ('running', 'cycling'))
      ))
    )
  )
$$;
revoke all on function sportmap.game_place_supports(text, text, text) from public, anon, authenticated, sportmap_discovery_reader;

-- Existing lifecycle and review functions keep their signatures and grants.
CREATE OR REPLACE FUNCTION public.sportmap_create_game(request_id uuid, target_sport_id text, target_venue_id text, local_start timestamp without time zone, slots integer, game_level text, game_choices jsonb DEFAULT '{}'::jsonb, game_description text DEFAULT ''::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  where v.id = target_venue_id and country.game_creation_enabled
    and sportmap.game_place_supports(v.id, target_sport_id, new_id);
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
$function$;

CREATE OR REPLACE FUNCTION public.sportmap_reschedule_game(target_game_id text, expected_revision integer, target_venue_id text, local_start timestamp without time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  where original.id = game.venue_id and country.reschedule_enabled
    and sportmap.game_place_supports(destination.id, game.sport_id, game.id);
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
$function$;

CREATE OR REPLACE FUNCTION public.sportmap_propose_venue(request_id uuid, proposal_kind text, target_venue text, venue_name text, venue_address text, evidence_url text, proposal_note text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid();existing sportmap.venue_proposals%rowtype;
begin
 if actor is null or not public.sportmap_account_access() then return 'forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended('venue-proposal:'||actor,0));
 select * into existing from sportmap.venue_proposals where id=request_id;
 if found then return case when existing.submitted_by=actor then 'saved' else 'invalid' end;end if;
 if request_id is null or proposal_kind is null or proposal_kind not in ('new','correction','closed') or venue_name is null or char_length(btrim(venue_name)) not between 3 and 160 or venue_address is null or char_length(btrim(venue_address)) not between 5 and 250 or proposal_note is null or char_length(btrim(proposal_note)) not between 10 and 500 or evidence_url is null or evidence_url !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+/[^[:space:]@]*$' or char_length(evidence_url)>500
 or not sportmap.valid_game_description(venue_name) or not sportmap.valid_game_description(venue_address) or not sportmap.valid_game_description(proposal_note) then return 'invalid';end if;
 if proposal_kind<>'new' and not exists(select from sportmap.venues where id=target_venue and is_public and session_kind is null) then return 'invalid';end if;
 if (select count(*) from sportmap.venue_proposals where submitted_by=actor and created_at>clock_timestamp()-interval '1 day')>=5 or (select count(*) from sportmap.venue_proposals where submitted_by=actor and status='pending')>=10 then return 'limited';end if;
 insert into sportmap.venue_proposals(id,submitted_by,kind,venue_id,name,address,source_url,note) values(request_id,actor,proposal_kind,case when proposal_kind='new' then null else target_venue end,btrim(venue_name),btrim(venue_address),evidence_url,btrim(proposal_note));return 'saved';
end $function$;

CREATE OR REPLACE FUNCTION public.sportmap_venue_proposal_queue(before_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.sportmap_is_admin() or not public.sportmap_account_access() then return null;end if;
 return (select coalesce(jsonb_agg(to_jsonb(row)),'[]') from (select id,kind,venue_id,name,address,source_url,note,status,revision,created_at,origin,session_venue_id,
 (select v.city_id from sportmap.venues v where v.id=session_venue_id) as city_id,
 (select jsonb_build_object('lng',extensions.st_x(v.point),'lat',extensions.st_y(v.point)) from sportmap.venues v where v.id=session_venue_id) as point from sportmap.venue_proposals where status='pending' and (before_id is null or id>before_id) order by id limit 30)row);
end $function$;

CREATE OR REPLACE FUNCTION public.sportmap_review_venue_proposal(proposal_id uuid, expected_revision integer, decision text, review jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid();p sportmap.venue_proposals%rowtype;city sportmap.cities%rowtype;verified_point extensions.geometry;target text;v_review_note text:=btrim(review->>'note');sports text[];
begin
 if actor is null or not public.sportmap_is_admin() or not public.sportmap_account_access() then return 'forbidden';end if;
 if expected_revision is null or expected_revision<0 or decision is null or decision not in ('reject','publish','merge','closed') or review is null or jsonb_typeof(review)<>'object' or octet_length(review::text)>6000 or v_review_note is null or char_length(v_review_note) not between 10 and 500 or not sportmap.valid_game_description(v_review_note) then return 'invalid';end if;
 select * into p from sportmap.venue_proposals where id=proposal_id for update;
 if not found or p.status<>'pending' or p.revision<>expected_revision then return 'stale';end if;
 if decision='reject' then update sportmap.venue_proposals set status='rejected',revision=revision+1,reviewed_at=clock_timestamp(),reviewed_by=actor,review_note=v_review_note where id=proposal_id;return 'saved';end if;
 target:=case when p.kind='new' then 'proposal-'||p.id::text else p.venue_id end;
 if decision='merge' then
  target:=review->>'venue_id';if not exists(select from sportmap.venues where id=target and is_public and session_kind is null) then return 'invalid';end if;
 elsif decision='closed' then
  if p.kind<>'closed' or target is null or not exists(select from sportmap.venues where id=target and session_kind is null) then return 'invalid';end if;
  if exists(select from sportmap.games where venue_id=target and starts_at>now() and status='open') then return 'conflict';end if;
  update sportmap.venues set is_public=false where id=target;
 else
  if p.kind='closed' or review->>'public_access_confirmed' is distinct from 'true' or review->>'source_url' is null or review->>'source_url' !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+/[^[:space:]@]*$' or char_length(review->>'source_url')>500 or review->>'licence' is null or review->>'licence' not in ('permission','CC0','ODbL-1.0') then return 'invalid';end if;
  if review->>'name' is null or char_length(btrim(review->>'name')) not between 3 and 160 or review->>'address' is null or char_length(btrim(review->>'address')) not between 5 and 250 or not sportmap.valid_game_description(review->>'name') or not sportmap.valid_game_description(review->>'address') then return 'invalid';end if;
  select * into city from sportmap.cities where id=review->>'city_id';if not found then return 'invalid';end if;
  if jsonb_typeof(review->'lng') is distinct from 'number' or jsonb_typeof(review->'lat') is distinct from 'number' then return 'invalid';end if;
  verified_point:=extensions.st_setsrid(extensions.st_makepoint((review->>'lng')::float8,(review->>'lat')::float8),4326);
  if not extensions.st_covers(city.bounds,verified_point) or (city.search_region_id is not null and not exists(select from sportmap.search_regions where id=city.search_region_id and extensions.st_covers(geometry,verified_point))) then return 'invalid';end if;
  if jsonb_typeof(review->'sports') is distinct from 'array' or jsonb_array_length(review->'sports') not between 1 and 9 then return 'invalid';end if;
  select array_agg(distinct value) into sports from jsonb_array_elements_text(review->'sports');if exists(select from unnest(sports)s where not exists(select from sportmap.sports where id=s)) then return 'invalid';end if;
  -- Serialize publication to avoid duplicate races. A nearby same-name record needs merge review.
  perform pg_advisory_xact_lock(hashtextextended('venue-publication',0));
  if exists(select from sportmap.venues v where v.id<>target and v.session_kind is null and lower(btrim(v.name))=lower(btrim(review->>'name')) and extensions.st_dwithin(v.point::extensions.geography,verified_point::extensions.geography,250)) then return 'duplicate';end if;
  if p.kind='correction' and exists(select from sportmap.games where venue_id=target and starts_at>now() and status='open') then return 'conflict';end if;
  insert into sportmap.venues(id,city_id,name,area,point,is_public) values(target,city.id,btrim(review->>'name'),btrim(review->>'address'),verified_point,true) on conflict(id) do update set city_id=excluded.city_id,name=excluded.name,area=excluded.area,point=excluded.point,is_public=true;
  delete from sportmap.venue_sports where venue_id=target;insert into sportmap.venue_sports(venue_id,sport_id) select target,unnest(sports);
  insert into sportmap.venue_editorial_sources(venue_id,source_url,licence,verified_at,proposal_id,verified_by) values(target,review->>'source_url',review->>'licence',clock_timestamp(),p.id,actor) on conflict(venue_id) do update set source_url=excluded.source_url,licence=excluded.licence,verified_at=excluded.verified_at,proposal_id=excluded.proposal_id,verified_by=excluded.verified_by;
 end if;
 update sportmap.venue_proposals set status=case decision when 'publish' then 'published' when 'merge' then 'merged' else 'closed' end,verified_venue=target,revision=revision+1,reviewed_at=clock_timestamp(),reviewed_by=actor,review_note=v_review_note where id=proposal_id;return 'saved';
end $function$;

-- Store a receipt independent of later schedule edits. A retry can return its original
-- result after a lost response, including after the game has moved to another place.
create table sportmap.session_write_receipts (
  actor_id uuid not null references auth.users on delete cascade,
  request_id uuid not null,
  fingerprint bytea not null,
  outcome text not null check (outcome in ('created', 'rescheduled', 'unchanged')),
  primary key (actor_id, request_id)
);
alter table sportmap.session_write_receipts enable row level security;
revoke all on sportmap.session_write_receipts from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.resolve_session_place(location jsonb, game_id text, sport_id text, country_code text)
returns text language plpgsql set search_path = '' as $$
declare
  place_kind text := location->>'kind';
  place_name text := btrim(location->>'name');
  place_address text := btrim(location->>'address');
  place_city sportmap.cities%rowtype;
  pin extensions.geometry;
  longitude numeric;
  latitude numeric;
  place_id text;
begin
  if jsonb_typeof(location) is distinct from 'object' or octet_length(location::text) > 2048 then return null; end if;

  if place_kind = 'catalog' then
    if location - array['kind','venueId'] <> '{}' or jsonb_typeof(location->'venueId') is distinct from 'string' then return null; end if;
    return (
      select v.id from sportmap.venues v join sportmap.cities c on c.id = v.city_id
      where v.id = location->>'venueId' and v.session_kind is null and c.country_code = resolve_session_place.country_code
        and sportmap.game_place_supports(v.id, resolve_session_place.sport_id, game_id)
    );
  end if;

  if place_kind is null
    or not ((place_kind = 'meeting' and sport_id in ('running','cycling')) or (place_kind = 'facility' and sport_id not in ('running','cycling')))
    or location - array['kind','cityId','name','address','point','publicAcknowledged'] <> '{}'
    or location->'publicAcknowledged' is distinct from 'true'::jsonb
    or jsonb_typeof(location->'name') is distinct from 'string'
    or jsonb_typeof(location->'address') is distinct from 'string'
    or jsonb_typeof(location->'cityId') is distinct from 'string'
    or char_length(place_name) not between 3 and 160 or char_length(place_address) not between 5 and 250
    or place_name ~ '[[:cntrl:]]' or place_address ~ '[[:cntrl:]]'
    or not sportmap.valid_game_description(place_name) or not sportmap.valid_game_description(place_address)
    or jsonb_typeof(location->'point') is distinct from 'object'
    or (location->'point') - array['lng','lat'] <> '{}'
    or jsonb_typeof(location#>'{point,lng}') is distinct from 'number'
    or jsonb_typeof(location#>'{point,lat}') is distinct from 'number'
  then return null; end if;

  longitude := (location#>>'{point,lng}')::numeric;
  latitude := (location#>>'{point,lat}')::numeric;
  if longitude not between -180 and 180 or latitude not between -90 and 90 then return null; end if;
  pin := extensions.st_setsrid(extensions.st_makepoint(longitude::float8, latitude::float8), 4326);

  select c.* into place_city from sportmap.cities c
  join sportmap.countries co on co.code = c.country_code
  where c.id = location->>'cityId' and c.country_code = resolve_session_place.country_code
    and co.session_locations_enabled and extensions.st_covers(co.bounds, pin) and extensions.st_covers(c.bounds, pin)
    and (c.search_region_id is null or exists (
      select from sportmap.search_regions r where r.id = c.search_region_id and extensions.st_covers(r.geometry, pin)
    ));
  if not found then return null; end if;

  select v.id into place_id from sportmap.venues v
    where v.session_game_id = game_id and v.session_kind = place_kind and v.is_public
      and v.city_id = place_city.id and v.name = place_name and v.area = place_address and extensions.st_equals(v.point, pin);
  if found then return place_id; end if;

  place_id := 'session-place-' || gen_random_uuid()::text;
  insert into sportmap.venues (id, city_id, name, area, point, is_public, session_kind, session_game_id)
  values (place_id, place_city.id, place_name, place_address, pin, true, place_kind, game_id);

  if place_kind = 'facility' then
    insert into sportmap.venue_proposals (id, submitted_by, kind, name, address, note, origin, session_venue_id)
    values (gen_random_uuid(), auth.uid(), 'new', place_name, place_address,
      'Khai khi tạo hoặc đổi địa điểm buổi chơi.', 'session', place_id);
  end if;
  return place_id;
end
$$;
revoke all on function sportmap.resolve_session_place(jsonb, text, text, text) from public, anon, authenticated, sportmap_discovery_reader;

create function public.sportmap_create_session(
  request_id uuid, target_country text, target_sport_id text, location jsonb, local_start timestamp,
  slots integer, game_level text, game_choices jsonb, game_description text, game_brief jsonb, source_intent uuid,
  game_domain jsonb, goalkeepers integer, outfield_players integer
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  new_id text := 'game-' || request_id::text;
  place_id text;
  outcome text;
  previous sportmap.session_write_receipts%rowtype;
  payload bytea := sha256(convert_to(jsonb_build_array('create',target_country,target_sport_id,location,local_start,slots,
    game_level,game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players)::text,'UTF8'));
begin
  if actor is null or not public.sportmap_account_access() or not sportmap.aa_profile_policy()
    or sportmap.session_location_capability(target_country) is distinct from 1 then return 'forbidden'; end if;
  if request_id is null then return 'invalid'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:' || actor || ':' || request_id, 0));
  select * into previous from sportmap.session_write_receipts r where r.actor_id = actor and r.request_id = sportmap_create_session.request_id;
  if found then return case when previous.fingerprint = payload then previous.outcome else 'invalid' end; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:' || actor, 0));
  if exists (select from sportmap.games g where g.id = new_id) then return 'invalid'; end if;
  if location->>'kind' <> 'catalog' and game_brief->>'booking' = 'host-confirmed' then return 'invalid_brief'; end if;
  begin
    place_id := sportmap.resolve_session_place(location, new_id, target_sport_id, target_country);
    if place_id is null then return 'invalid_location'; end if;
    outcome := public.sportmap_create_game_v3(request_id,target_sport_id,place_id,local_start,slots,
      game_level,game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players);
    if outcome is distinct from 'created' then raise sqlstate 'SM501'; end if;
    insert into sportmap.session_write_receipts values (actor, request_id, payload, outcome);
    return outcome;
  exception when sqlstate 'SM501' then
    return outcome;
  end;
end
$$;
revoke all on function public.sportmap_create_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer)
from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_create_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer)
to authenticated;

create function public.sportmap_session_location(target_game text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('venueId',v.id,'kind',coalesce(v.session_kind,'catalog'),'cityId',v.city_id,
    'name',v.name,'address',v.area,'point',jsonb_build_object('lng',extensions.st_x(v.point),'lat',extensions.st_y(v.point)),
    'available',v.is_public)
  from sportmap.games g join sportmap.venues v on v.id = g.venue_id
  where g.id = target_game and g.host_user_id = auth.uid() and public.sportmap_account_access()
$$;
revoke all on function public.sportmap_session_location(text) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_session_location(text) to authenticated;

create function public.sportmap_reschedule_session(
  request_id uuid, target_game_id text, expected_revision integer, location jsonb, local_start timestamp, game_domain jsonb
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  country text;
  place_id text;
  outcome text;
  previous sportmap.session_write_receipts%rowtype;
  payload bytea := sha256(convert_to(jsonb_build_array('reschedule',target_game_id,expected_revision,location,local_start,game_domain)::text,'UTF8'));
begin
  if actor is null or not public.sportmap_account_access() or not sportmap.aa_profile_policy() then return 'forbidden'; end if;
  if request_id is null then return 'invalid'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:' || actor || ':' || request_id, 0));
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  select c.country_code into country from sportmap.venues v join sportmap.cities c on c.id = v.city_id where v.id = game.venue_id;
  if sportmap.session_location_capability(country) is distinct from 1 then return 'forbidden'; end if;

  select * into previous from sportmap.session_write_receipts r where r.actor_id = actor and r.request_id = sportmap_reschedule_session.request_id;
  if found then return case when previous.fingerprint = payload then previous.outcome else 'invalid' end; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  begin
    place_id := case when location is null then game.venue_id
      else sportmap.resolve_session_place(location, game.id, game.sport_id, country) end;
    if place_id is null then return 'invalid_location'; end if;
    outcome := public.sportmap_reschedule_game_v2(game.id, expected_revision, place_id, local_start, game_domain);
    if outcome not in ('rescheduled', 'unchanged') or outcome is null then raise sqlstate 'SM501'; end if;
    if outcome = 'rescheduled' then
      update sportmap.game_schedule_history set sport_domain = game.sport_domain
      where game_id = game.id and revision = game.schedule_revision;
    end if;
    if place_id <> game.venue_id then
      update sportmap.games set brief = brief - 'booking' where id = game.id;
    end if;
    insert into sportmap.session_write_receipts values (actor, request_id, payload, outcome);
    return outcome;
  exception when sqlstate 'SM501' then
    return outcome;
  end;
end
$$;
revoke all on function public.sportmap_reschedule_session(uuid,text,integer,jsonb,timestamp,jsonb) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_reschedule_session(uuid,text,integer,jsonb,timestamp,jsonb) to authenticated;

create or replace function sportmap.public_game_facts(target_game text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('address',v.area,'sport_name',s.name_vi,'has_host',g.host_user_id is not null,
    'location_kind',coalesce(v.session_kind,'catalog'),
    'location_point',jsonb_build_object('lng',extensions.st_x(v.point),'lat',extensions.st_y(v.point)))
  from sportmap.games g join sportmap.venues v on v.id = g.venue_id join sportmap.sports s on s.id = g.sport_id
  where g.id = target_game and exists (select from sportmap.public_game(target_game))
$$;

notify pgrst, 'reload schema';
