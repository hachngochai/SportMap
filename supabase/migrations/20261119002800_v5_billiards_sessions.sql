create table sportmap.billiards_venue_tables (
  venue_id text primary key references sportmap.venues on delete cascade,
  disciplines text[] not null check(cardinality(disciplines) between 1 and 2 and disciplines <@ array['pool','carom']
    and array_position(disciplines,null) is null),
  source_url text not null check(char_length(source_url)<=500 and source_url~'^https://[A-Za-z0-9.-]+/[^[:space:]]+$'),
  checked_at timestamptz not null,
  version integer not null check(version>0)
);
alter table sportmap.billiards_venue_tables enable row level security;
revoke all on sportmap.billiards_venue_tables from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.billiards_venue_permits(venue text,discipline text)
returns boolean language sql stable set search_path='' as $$
  -- Only a complete inventory reviewed by an operator can rule out a table type.
  select not exists(select from sportmap.billiards_venue_tables t where t.venue_id=venue and not(discipline=any(t.disciplines)))
$$;

create function sportmap.billiards_integer(value jsonb,maximum integer)
returns boolean language sql immutable set search_path='' as $$
  select case when value='null'::jsonb then true
    when jsonb_typeof(value)='number' then (value::text)::numeric between 1 and maximum
      and trunc((value::text)::numeric)=(value::text)::numeric
    else false end
$$;

create function sportmap.valid_billiards_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  disc text:=plan->>'discipline';
  is_pool boolean:=disc='pool';
  program text:=plan->>'program';
  target jsonb:=plan->'target';
  handicap jsonb:=plan->'handicap';
  common_keys text[]:=array['version','discipline','program','tables','cue','costBasis','guide','tableNote','target','handicap'];
begin
  if jsonb_typeof(plan) is distinct from 'object' or octet_length(plan::text)>2600
    or not coalesce(disc in ('pool','carom'),false)
    or not coalesce(program in ('duel','rotation','practice','social'),false)
    or plan-(common_keys||case when is_pool then 'breaks'::text else 'innings'::text end)<>'{}'::jsonb
    or plan->'version' is distinct from '1'::jsonb
    or not sportmap.valid_court_labels(plan->'tables')
    or jsonb_typeof(plan->'guide') is distinct from 'boolean'
    or jsonb_typeof(plan->'tableNote') is distinct from 'string'
    or char_length(plan->>'tableNote')>240 or plan->>'tableNote'<>btrim(plan->>'tableNote')
    or not sportmap.valid_game_description(plan->>'tableNote')
    or not coalesce(plan->>'cue' in ('unknown','bring','venue-loan','host-loan'),false)
    or not coalesce(plan->>'costBasis' in ('unknown','table-hour','split-table','host-table'),false)
    or not sportmap.billiards_integer(target,case when is_pool then 20 else 200 end)
  then return false; end if;
  if (program='duel' and jsonb_array_length(plan->'tables')<>1)
    or (program<>'practice' and plan->>'guide'='true')
    or (is_pool and plan->'breaks' is distinct from 'null'::jsonb
      and not coalesce(plan->>'breaks' in ('alternate','winner','at-table'),false))
    or (not is_pool and not sportmap.billiards_integer(plan->'innings',200))
  then return false; end if;
  if handicap='null'::jsonb then return true; end if;
  if program<>'duel' or target='null'::jsonb or jsonb_typeof(handicap) is distinct from 'object'
    or handicap-array['unit','receiver','amount']<>'{}'::jsonb
    or handicap->>'unit' is distinct from (case when is_pool then 'racks' else 'points' end)
    or not coalesce(handicap->>'receiver' in ('host','opponent'),false)
    or jsonb_typeof(handicap->'amount') is distinct from 'number'
    or not sportmap.billiards_integer(handicap->'amount',case when is_pool then 19 else 199 end)
  then return false; end if;
  return (handicap->>'amount')::numeric < (target::text)::numeric;
end
$$;

create function sportmap.billiards_assessment_matches(plan jsonb,assessment jsonb)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(plan->>'discipline'=assessment->>'disciplineId'
    and (not(assessment->'metrics'?'caromAverage') or assessment->'context'?'averageContext'),false)
$$;

create function sportmap.billiards_capacity_matches(plan jsonb,total integer,simultaneous integer,host_plays boolean)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(case when plan->>'program'='duel' then total=2 and simultaneous=2 and host_plays
    else simultaneous<=2*jsonb_array_length(plan->'tables') end,false)
$$;

create or replace function sportmap.session_court_plan(g sportmap.games)
returns jsonb language sql immutable set search_path='' as $$
  select case g.sport_id when 'badminton' then g.brief->'badminton' when 'pickleball' then g.brief->'pickleball'
    when 'tennis' then g.brief->'tennis'
    when 'basketball' then case when g.brief->'basketball'->>'program' in ('pickup','recruit') then
      jsonb_build_object('mode','rotation','courts',g.brief->'basketball'->'courts','rotation',g.brief->'basketball'->'rotation') end
    when 'billiards' then case when g.brief->'billiards'->>'program'='rotation' then
      jsonb_build_object('mode','singles','courts',g.brief->'billiards'->'tables') end
  end
$$;

create function sportmap.assert_billiards_session() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  game sportmap.games%rowtype;
  capacity sportmap.session_capacity%rowtype;
  plan jsonb;
  id_to_check text;
begin
  id_to_check:=case when tg_table_name='games' then (to_jsonb(new)->>'id')
    else coalesce(to_jsonb(new),to_jsonb(old))->>'game_id' end;
  select * into game from sportmap.games g where g.id=id_to_check and g.sport_id='billiards' and g.brief?'billiards';
  if not found then return null; end if;
  plan:=game.brief->'billiards';
  select * into capacity from sportmap.session_capacity c where c.game_id=game.id;
  if not sportmap.billiards_assessment_matches(plan,game.sport_domain)
    or not sportmap.billiards_capacity_matches(plan,capacity.participant_limit,capacity.simultaneous,capacity.host_plays)
    or not sportmap.billiards_venue_permits(game.venue_id,plan->>'discipline')
    or (plan->>'program'='duel' and exists(
      select from sportmap.game_guest_seats s where s.game_id=game.id and s.state in ('held','linked')))
  then raise check_violation using message='Billiards format, table or capacity is incompatible'; end if;
  return null;
end
$$;
create constraint trigger billiards_game_plan after insert or update of sport_domain,brief,venue_id on sportmap.games
  deferrable initially deferred for each row execute function sportmap.assert_billiards_session();
create constraint trigger billiards_capacity_plan after insert or update or delete on sportmap.session_capacity
  deferrable initially deferred for each row execute function sportmap.assert_billiards_session();

revoke all on function sportmap.billiards_venue_permits(text,text),sportmap.billiards_integer(jsonb,integer),
  sportmap.valid_billiards_plan(jsonb),sportmap.billiards_assessment_matches(jsonb,jsonb),
  sportmap.billiards_capacity_matches(jsonb,integer,integer,boolean),sportmap.assert_billiards_session()
  from public,anon,authenticated,sportmap_discovery_reader;

create or replace function sportmap.valid_session_brief(sport text,b jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 if b is null or jsonb_typeof(b)<>'object' then return false; end if;
 if b ? 'billiards' then
  if sport<>'billiards' or not sportmap.valid_billiards_plan(b->'billiards')
    or (b->'billiards'->'target'='null'::jsonb and not(b?'duration')) then return false; end if;
  b:=b-'billiards';
 end if;
 if b ? 'basketball' then
  if sport<>'basketball' or not sportmap.valid_basketball_plan(b->'basketball') or b?'booking' then return false; end if;
  b:=b-'basketball';
 end if;
 if b ? 'tennis' then
  if sport<>'tennis' or not sportmap.valid_tennis_plan(b->'tennis') or not(b?'duration') then return false; end if;
  b:=b-'tennis';
 end if;
 if b ? 'badminton' then
  if sport<>'badminton' or not sportmap.valid_badminton_plan(b->'badminton') then return false; end if;
  b:=b-'badminton';
 end if;
 if b ? 'pickleball' then
  if sport<>'pickleball' or sportmap.valid_pickleball_plan(b->'pickleball') is not true then return false; end if;
  b:=b-'pickleball';
 end if;
 if octet_length(b::text)>1024 then return false; end if;
 allowed:=array['cost','amount','unit','duration','booking'];
 if sport='running' then allowed:=allowed||array['distance_km','pace_min','pace_max','multiple_paces'];
 elsif sport='cycling' then allowed:=allowed||array['distance_km','speed_min','speed_max','regroup'];
 elsif sport='pickleball' then allowed:=allowed||array['dupr_min','dupr_max']; end if;
 for k,v in select * from jsonb_each(b) loop
  if not(k=any(allowed)) then return false; end if;
  if k in('cost','unit','booking') then
   if jsonb_typeof(v)<>'string' then return false; end if;
   if k='cost' and b->>k not in('unknown','free','shared','estimate') then return false; end if;
   if k='unit' and b->>k not in('person','session') then return false; end if;
   if k='booking' and (sport in('running','cycling') or b->>k not in('unknown','host-confirmed')) then return false; end if;
  elsif k in('multiple_paces','regroup') then
   if jsonb_typeof(v)<>'boolean' then return false; end if;
  else
   if jsonb_typeof(v)<>'number' then return false; end if;
   n:=(b->>k)::numeric;
   if k='amount' and (n<1 or n>5000000 or trunc(n)<>n) then return false; end if;
   if k='duration' and (n<15 or n>720 or trunc(n)<>n) then return false; end if;
   if k='distance_km' and ((sport='running' and (n<.5 or n>200)) or (sport='cycling' and(n<1 or n>1000))) then return false; end if;
   if k in('pace_min','pace_max') and(n<120 or n>1800 or trunc(n)<>n) then return false; end if;
   if k in('speed_min','speed_max') and(n<5 or n>80) then return false; end if;
   if k in('dupr_min','dupr_max') and(n<0 or n>10) then return false; end if;
  end if;
 end loop;
 if b->>'cost'='estimate' then
  if not(b?'amount' and b?'unit') then return false; end if;
 elsif b?'amount' or b?'unit' then return false; end if;
 if (b?'pace_min')<>(b?'pace_max') or (b?'speed_min')<>(b?'speed_max') or (b?'dupr_min')<>(b?'dupr_max') then return false; end if;
 if (b?'pace_min' and (b->>'pace_min')::numeric>(b->>'pace_max')::numeric)
  or (b?'speed_min' and (b->>'speed_min')::numeric>(b->>'speed_max')::numeric)
  or (b?'dupr_min' and (b->>'dupr_min')::numeric>(b->>'dupr_max')::numeric) then return false; end if;
 return true;
end $$;

create or replace function public.sportmap_create_preset_session(
  request_id uuid, target_country text, target_sport_id text, location jsonb, local_start timestamp,
  slots integer, game_level text, game_choices jsonb, game_description text, game_brief jsonb, source_intent uuid,
  game_domain jsonb, goalkeepers integer, outfield_players integer, capacity jsonb, offline_guests jsonb,
  preset text, preset_version integer, game_name text
) returns text language plpgsql security definer set search_path='' as $$
declare
  new_game text := 'game-' || request_id::text;
  title text := btrim(game_name);
  outcome text;
  old_fingerprint bytea;
  fingerprint bytea:=sha256(convert_to(jsonb_build_array(preset,preset_version,title)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if title is null or char_length(title) not between 3 and 96 or title ~ '[[:cntrl:]]'
    or not sportmap.valid_game_description(title)
    or not exists(select from sportmap.session_preset_catalog c
      where c.sport_id=target_sport_id and c.preset_id=preset and c.version=preset_version)
  then return 'invalid_preset'; end if;

  if target_sport_id='tennis' and (not(game_brief?'tennis') or game_brief is null
    or (preset='fill-fourth') is distinct from (game_brief->'tennis'->>'recruitment'='fill-fourth')) then return 'invalid_preset'; end if;
  if target_sport_id='basketball' and game_brief->'basketball'->>'program' is distinct from preset then return 'invalid_preset'; end if;
  if target_sport_id='basketball' and sportmap.valid_basketball_plan(game_brief->'basketball') and
    (case when jsonb_typeof(capacity->'simultaneous')='number' and (capacity->>'simultaneous')::numeric between 1 and 101
      then not sportmap.valid_basketball_capacity(game_brief->'basketball',game_domain->>'formatId',(capacity->>'simultaneous')::numeric::integer)
      else false end) then return 'invalid_basketball'; end if;
  if target_sport_id='billiards' then
    if game_brief->'billiards'->>'program' is distinct from
      (case when preset in ('pool-duel','carom-duel') then 'duel' else preset end) then return 'invalid_preset'; end if;
    if sportmap.valid_billiards_plan(game_brief->'billiards') then
      if not sportmap.billiards_assessment_matches(game_brief->'billiards',game_domain)
        or (game_brief->'billiards'->>'program'='duel' and
          (slots is distinct from 1 or offline_guests is distinct from '[]'::jsonb
            or not (capacity @> '{"participantLimit":2,"simultaneous":2,"hostPlays":true}'::jsonb)))
        or (case when jsonb_typeof(capacity->'simultaneous')='number' then
          (capacity->>'simultaneous')::numeric > 2*jsonb_array_length(game_brief->'billiards'->'tables') else false end)
      then return 'invalid_billiards'; end if;
      if location->>'kind'='catalog' and not sportmap.billiards_venue_permits(location->>'venueId',game_brief->'billiards'->>'discipline')
      then return 'incompatible_billiards_table'; end if;
    end if;
  end if;
  outcome:=public.sportmap_create_session_v2(request_id,target_country,target_sport_id,location,local_start,slots,
    game_level,game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players,capacity,offline_guests);
  if outcome is distinct from 'created' then return outcome; end if;
  select creation_fingerprint into old_fingerprint from sportmap.game_session_presets where game_id=new_game;
  if found then return case when old_fingerprint=fingerprint then 'created' else 'invalid_preset' end; end if;

  insert into sportmap.game_session_presets values(new_game,target_sport_id,preset,preset_version,fingerprint);
  update sportmap.games set title_vi=title,title_en=title where id=new_game;
  return 'created';
end
$$;

create or replace function sportmap.assert_court_capacity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  plan jsonb;
  slot_limit integer;
  player_limit integer;
  format text;
  sport text;
begin
  select case when g.sport_id='basketball' then g.brief->'basketball' else sportmap.session_court_plan(g) end,g.sport_domain->>'formatId',c.simultaneous,c.participant_limit,g.sport_id
    into plan,format,slot_limit,player_limit,sport
  from sportmap.games g left join sportmap.session_capacity c on c.game_id=g.id
  where g.id=case when tg_table_name='games' then (to_jsonb(new)->>'id') else coalesce(to_jsonb(new),to_jsonb(old))->>'game_id' end;
  if sport='billiards' then return null; end if;
  if sport='basketball' and plan is not null then
    if not sportmap.valid_basketball_capacity(plan,format,slot_limit)
      then raise check_violation using message='Basketball court capacity does not match the session format'; end if;
    return null;
  end if;
  if plan is not null and (slot_limit is null or slot_limit>sportmap.badminton_plan_limit(plan,format)
    or sport='tennis' and plan->>'recruitment'='fill-fourth' and (player_limit<>4 or slot_limit<>4)) then
    raise check_violation using message=initcap(sport)||' court capacity does not match the session format';
  end if;
  return null;
end
$$;
notify pgrst,'reload schema';
