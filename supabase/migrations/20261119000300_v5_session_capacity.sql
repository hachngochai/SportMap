-- Participant limits describe the room for the whole session. The existing game
-- allocation is shared by individuals, pair holds and offline guests.
create table sportmap.session_capacity (
  game_id text primary key references sportmap.games(id) on delete cascade,
  participant_limit integer not null check (participant_limit between 1 and 101),
  simultaneous integer not null check (simultaneous between 1 and participant_limit),
  host_plays boolean not null,
  creation_fingerprint bytea not null
);
alter table sportmap.session_capacity enable row level security;
revoke all on sportmap.session_capacity from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.valid_session_capacity(plan jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare total numeric; simultaneous numeric;
begin
  if jsonb_typeof(plan) is distinct from 'object' or octet_length(plan::text) > 2400 then return false; end if;
  if plan - array['participantLimit','simultaneous','hostPlays'] <> '{}'
    or jsonb_typeof(plan->'participantLimit') is distinct from 'number'
    or jsonb_typeof(plan->'simultaneous') is distinct from 'number'
    or jsonb_typeof(plan->'hostPlays') is distinct from 'boolean' then return false; end if;
  total := (plan->>'participantLimit')::numeric;
  simultaneous := (plan->>'simultaneous')::numeric;
  return total between 1 and 101 and simultaneous between 1 and total
    and total = trunc(total) and simultaneous = trunc(simultaneous);
end
$$;
revoke all on function sportmap.valid_session_capacity(jsonb) from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.session_slot_usage(game_id text)
returns table (guest_count integer, held_allocations integer)
language sql stable set search_path='' as $$
  with guests as (select count(*)::int n from sportmap.game_guest_seats s where s.game_id = $1 and s.state = 'held')
  select guests.n, guests.n
    + (select count(*)::int from sportmap.participations p where p.game_id = $1 and p.status in ('confirmed','offered','needs_reconfirmation'))
    + 2 * (select count(*)::int from sportmap.game_pair_requests r where r.game_id = $1 and r.status = 'offered')
  from guests
$$;
revoke all on function sportmap.session_slot_usage(text) from public, anon, authenticated, sportmap_discovery_reader;

create function public.sportmap_create_session_v2(
  request_id uuid, target_country text, target_sport_id text, location jsonb, local_start timestamp,
  slots integer, game_level text, game_choices jsonb, game_description text, game_brief jsonb, source_intent uuid,
  game_domain jsonb, goalkeepers integer, outfield_players integer, capacity jsonb, offline_guests jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  new_game text := 'game-' || request_id::text;
  participant_limit integer;
  simultaneous integer;
  host_plays boolean;
  guests integer;
  guest_goalkeepers integer;
  guest_outfield integer;
  outcome text;
  previous bytea;
  fingerprint bytea := sha256(convert_to(jsonb_build_array(capacity,offline_guests)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if not sportmap.valid_session_capacity(capacity)
    or jsonb_typeof(offline_guests) is distinct from 'array' or octet_length(offline_guests::text) > 2000 then
    return 'invalid_capacity';
  end if;
  participant_limit := (capacity->>'participantLimit')::numeric::integer;
  simultaneous := (capacity->>'simultaneous')::numeric::integer;
  host_plays := (capacity->>'hostPlays')::boolean;
  guests := jsonb_array_length(offline_guests);
  if slots is null or slots not between 1 and 100 or slots + guests + host_plays::integer > participant_limit
    or (goalkeepers is null) <> (outfield_players is null)
    or (goalkeepers is not null and (goalkeepers not between 0 and 100 or outfield_players not between 0 and 100
      or goalkeepers + outfield_players <> slots)) then return 'invalid_capacity'; end if;
  if exists (select from jsonb_array_elements(offline_guests) as g(value)
    where (goalkeepers is null and g.value <> 'null'::jsonb)
       or (goalkeepers is not null and g.value not in ('"goalkeeper"'::jsonb,'"outfield"'::jsonb)))
  then return 'invalid_capacity'; end if;
  select count(*) filter (where g.value = 'goalkeeper'), count(*) filter (where g.value = 'outfield')
  into guest_goalkeepers, guest_outfield from jsonb_array_elements_text(offline_guests) as g(value);

  outcome := public.sportmap_create_session(request_id,target_country,target_sport_id,location,local_start,
    slots+guests,game_level,game_choices,game_description,game_brief,source_intent,game_domain,
    goalkeepers+guest_goalkeepers,outfield_players+guest_outfield);
  if outcome is distinct from 'created' then return outcome; end if;
  select s.creation_fingerprint into previous from sportmap.session_capacity s where s.game_id = new_game;
  if found then return case when previous = fingerprint then 'created' else 'invalid_capacity' end; end if;
  insert into sportmap.session_capacity values (new_game,participant_limit,simultaneous,host_plays,fingerprint);
  insert into sportmap.game_guest_seats (id,game_id,alias,position)
    select gen_random_uuid(), new_game, 'Khách ' || g.number::text, g.value
    from jsonb_array_elements_text(offline_guests) with ordinality as g(value,number);
  update sportmap.games set open_slots = slots where id = new_game;
  return 'created';
end
$$;

-- No client can bypass the occupancy contract once this migration is installed.
revoke execute on function public.sportmap_create_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer)
from authenticated;
revoke all on function public.sportmap_create_session_v2(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb)
from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_create_session_v2(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb)
to authenticated;

create function sportmap.session_capacity_facts(game_id text) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('participantLimit',p.participant_limit,'simultaneous',p.simultaneous,'hostPlays',p.host_plays)
  from sportmap.session_capacity p where p.game_id = $1
$$;
revoke all on function sportmap.session_capacity_facts(text) from public, anon, authenticated, sportmap_discovery_reader;

alter table sportmap.game_schedule_history add column session_capacity jsonb;

create function public.sportmap_update_session_capacity(
  target_game text, expected_revision integer, request_id uuid, capacity jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  previous_capacity jsonb;
  previous sportmap.session_write_receipts%rowtype;
  held integer;
  participant_limit integer;
  simultaneous integer;
  host_plays boolean;
  tick timestamptz := clock_timestamp();
  payload bytea := sha256(convert_to(jsonb_build_array('capacity',target_game,expected_revision,capacity)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or not sportmap.valid_session_capacity(capacity) then return 'invalid_capacity'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:' || actor || ':' || request_id, 0));
  select * into game from sportmap.games where id=target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if not sportmap.guest_seats_enabled(game) or game.status <> 'open' or game.starts_at <= tick then return 'unavailable'; end if;

  select * into previous from sportmap.session_write_receipts r
  where r.actor_id = actor and r.request_id = sportmap_update_session_capacity.request_id;
  if found then return case when previous.fingerprint = payload then previous.outcome else 'invalid_capacity' end; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  select held_allocations into held from sportmap.session_slot_usage(game.id);
  participant_limit := (capacity->>'participantLimit')::numeric::integer;
  simultaneous := (capacity->>'simultaneous')::numeric::integer;
  host_plays := (capacity->>'hostPlays')::boolean;
  -- Remaining allocations are left intact, including active offers and hard role limits.
  -- Free existing allocations explicitly before reducing below them.
  if participant_limit < held + game.open_slots + host_plays::integer then return 'invalid_capacity'; end if;
  previous_capacity := sportmap.session_capacity_facts(game.id);
  if previous_capacity = capacity then return 'unchanged'; end if;

  insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain,session_capacity)
    values(game.id,game.schedule_revision,game.venue_id,game.starts_at,game.fee_minor,tick,game.sport_domain,previous_capacity);
  insert into sportmap.session_capacity values(game.id,participant_limit,simultaneous,host_plays,payload)
    on conflict(game_id) do update set participant_limit=excluded.participant_limit,
      simultaneous=excluded.simultaneous,host_plays=excluded.host_plays;
  update sportmap.games set schedule_revision=schedule_revision+1 where id=game.id;
  update sportmap.participations
    set status=case when status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
      offer_expires_at=case when status in ('confirmed','needs_reconfirmation') then least(game.starts_at,tick+interval '24 hours') end
    where game_id=game.id and status in ('confirmed','needs_reconfirmation','pending','waitlisted','offered');
  insert into sportmap.session_write_receipts values (actor, request_id, payload, 'rescheduled');
  return 'rescheduled';
end
$$;
revoke all on function public.sportmap_update_session_capacity(text,integer,uuid,jsonb) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_update_session_capacity(text,integer,uuid,jsonb) to authenticated;

create function public.sportmap_game_capacity(target_game text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('plan',sportmap.session_capacity_facts(g.id),
    'allocated',u.held_allocations,'openSlots',g.open_slots,'revision',g.schedule_revision)
  from sportmap.games g cross join lateral sportmap.session_slot_usage(g.id) u
  where g.id=target_game and g.host_user_id=auth.uid() and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
$$;
revoke all on function public.sportmap_game_capacity(text) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_game_capacity(text) to authenticated;

create or replace function sportmap.public_game_facts(target_game text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('address',v.area,'sport_name',s.name_vi,'has_host',g.host_user_id is not null,
    'location_kind',coalesce(v.session_kind,'catalog'),
    'location_point',jsonb_build_object('lng',extensions.st_x(v.point),'lat',extensions.st_y(v.point)),
    'capacity', sportmap.session_capacity_facts(g.id))
  from sportmap.games g join sportmap.venues v on v.id = g.venue_id join sportmap.sports s on s.id = g.sport_id
  where g.id = target_game and exists (select from sportmap.public_game(target_game))
$$;

notify pgrst, 'reload schema';
