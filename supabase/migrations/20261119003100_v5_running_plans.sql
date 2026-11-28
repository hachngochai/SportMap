update sportmap.sport_domain_catalog c
set definition=jsonb_set(jsonb_set(c.definition,'{contexts,0,options}',
    (c.definition#>'{contexts,0,options}')||'{"id":"trail","label":"Trail"}'),
  '{contexts,1,options}',(c.definition#>'{contexts,1,options}')||'{"id":"no-drop","label":"Có người dẫn và chốt đoàn"}')
where c.sport_id='running' and c.version=1;
insert into sportmap.session_preset_catalog values
  ('running','easy',1,'road','social'),
  ('running','long',1,'road','social'),
  ('running','workout',1,'track','practice'),
  ('running','trail',1,'trail','social');

create function sportmap.valid_integer_between(value jsonb,lowest integer,highest integer)
returns boolean language sql immutable set search_path='' as $$
  select case when jsonb_typeof(value)='number' then (value::text)::numeric between lowest and highest
    and trunc((value::text)::numeric)=(value::text)::numeric else false end
$$;

create function sportmap.valid_outdoor_text(value jsonb,maximum integer,minimum integer default 0)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(value)='string' and char_length(value#>>'{}') between minimum and maximum
    and value#>>'{}' !~ '^[[:space:]]|[[:space:]]$' and sportmap.valid_game_description(value#>>'{}'),false)
$$;

create function sportmap.valid_outdoor_route(route jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  shape text:=route->>'shape';
  regroup text:=route->>'regroup';
begin
  if jsonb_typeof(route) is distinct from 'object'
    or route-array['shape','gatherBefore','finish','turnaround','landmark','link','regroup','regroupAt','leader','sweep','returnEarly']<>'{}'::jsonb
    or not coalesce(shape in ('loop','out-and-back','one-way'),false)
    or not coalesce(regroup in ('no-drop','wait','own-pace'),false)
    or not sportmap.valid_integer_between(route->'gatherBefore',0,180)
    or not sportmap.valid_outdoor_text(route->'finish',160,case when shape='one-way' then 1 else 0 end)
    or not sportmap.valid_outdoor_text(route->'turnaround',160)
    or shape<>'out-and-back' and route->>'turnaround'<>''
    or not sportmap.valid_outdoor_text(route->'landmark',180)
    or not sportmap.valid_outdoor_text(route->'regroupAt',160,case when regroup='wait' then 1 else 0 end)
    or not sportmap.valid_outdoor_text(route->'leader',80,case when regroup='no-drop' then 1 else 0 end)
    or not sportmap.valid_outdoor_text(route->'sweep',80,case when regroup='no-drop' then 1 else 0 end)
    or not sportmap.valid_outdoor_text(route->'returnEarly',200,case when regroup='no-drop' then 1 else 0 end)
  then return false; end if;
  if route->'link'='null'::jsonb then return true; end if;
  return coalesce(jsonb_typeof(route->'link')='string' and char_length(route->>'link')<=400
    and route->>'link'~*'^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?([/?#][^[:space:]\\]*)?$',false);
end
$$;

create function sportmap.valid_running_pace(pace jsonb)
returns boolean language sql immutable set search_path='' as $$
  select case when jsonb_typeof(pace) is distinct from 'object' then false
    else pace-array['fast','slow']='{}'::jsonb and sportmap.valid_integer_between(pace->'fast',120,1800)
      and sportmap.valid_integer_between(pace->'slow',120,1800) and (pace->'fast')<=(pace->'slow') end
$$;

create function sportmap.valid_running_distance(distance jsonb)
returns boolean language sql immutable set search_path='' as $$
  select case when jsonb_typeof(distance) is distinct from 'object' then false
    else distance-array['short','long']='{}'::jsonb and sportmap.valid_integer_between(distance->'short',500,200000)
      and sportmap.valid_integer_between(distance->'long',500,200000) and (distance->'short')<=(distance->'long') end
$$;

create function sportmap.valid_running_group(g jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(g) is distinct from 'object' or g-array['id','label','pace','distance','minutes','lead','quota']<>'{}'::jsonb
    or not coalesce(g->>'id'~*'^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$',false)
    or not sportmap.valid_outdoor_text(g->'label',48,2) or not sportmap.valid_outdoor_text(g->'lead',80)
    or not sportmap.valid_running_pace(g->'pace')
  then return false; end if;
  return coalesce(
    (g->'distance'='null'::jsonb or sportmap.valid_running_distance(g->'distance'))
    and (g->'minutes'='null'::jsonb or sportmap.valid_integer_between(g->'minutes',5,720))
    and (g->'quota'='null'::jsonb or sportmap.valid_integer_between(g->'quota',1,100))
    and (g->'distance'<>'null'::jsonb or g->'minutes'<>'null'::jsonb),false);
end
$$;

create function sportmap.valid_running_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  program text:=plan->>'program';
  goal jsonb:=plan->'goal';
  kind text:=goal->>'kind';
  workout jsonb:=plan->'workout';
  elevation jsonb:=plan->'elevation';
begin
  if jsonb_typeof(plan) is distinct from 'object' or octet_length(plan::text)>9000
    or plan-array['version','program','goal','route','pace','workout','runWalk','welcome','surface','elevation','water','parking','gear']<>'{}'::jsonb
    or plan->'version' is distinct from '1'::jsonb
    or not coalesce(program in ('easy','long','interval','tempo','trail'),false)
    or not coalesce(plan->>'surface' in ('paved','track','mixed','trail','unknown'),false)
    or jsonb_typeof(plan->'runWalk') is distinct from 'boolean' or jsonb_typeof(plan->'welcome') is distinct from 'boolean'
    or not sportmap.valid_outdoor_route(plan->'route') or not sportmap.valid_outdoor_text(plan->'water',180)
    or not sportmap.valid_outdoor_text(plan->'parking',160) or not sportmap.valid_outdoor_text(plan->'gear',180)
    or jsonb_typeof(goal) is distinct from 'object' or not coalesce(kind in ('duration','distance','groups'),false)
    or (plan->'pace' is distinct from 'null'::jsonb and not sportmap.valid_running_pace(plan->'pace'))
  then return false; end if;
  if elevation is distinct from 'null'::jsonb and (
    jsonb_typeof(elevation) is distinct from 'object' or elevation-array['meters','source']<>'{}'::jsonb
    or not sportmap.valid_integer_between(elevation->'meters',0,18000) or not sportmap.valid_outdoor_text(elevation->'source',160,3)
  ) then return false; end if;
  if program in ('interval','tempo') then
    if plan->'pace' is distinct from 'null'::jsonb or kind='groups'
      or jsonb_typeof(workout) is distinct from 'object' or workout-array['summary','fastPace','recoveryPace']<>'{}'::jsonb
      or not sportmap.valid_outdoor_text(workout->'summary',350,5)
      or (workout->'fastPace' is distinct from 'null'::jsonb and not sportmap.valid_running_pace(workout->'fastPace'))
      or (workout->'recoveryPace' is distinct from 'null'::jsonb and not sportmap.valid_running_pace(workout->'recoveryPace'))
      then return false; end if;
  elsif workout is distinct from 'null'::jsonb then return false;
  end if;
  if kind='duration' then return goal-array['kind','minutes']='{}'::jsonb and sportmap.valid_integer_between(goal->'minutes',5,720); end if;
  if kind='distance' then return goal-array['kind','distance','expectedMinutes']='{}'::jsonb
    and sportmap.valid_running_distance(goal->'distance')
    and (goal->'expectedMinutes'='null'::jsonb or sportmap.valid_integer_between(goal->'expectedMinutes',5,720)); end if;
  if goal-array['kind','groups']<>'{}'::jsonb or jsonb_typeof(goal->'groups') is distinct from 'array'
    or plan->'pace' is distinct from 'null'::jsonb then return false; end if;
  return jsonb_array_length(goal->'groups') between 2 and 6
    and not exists(select from jsonb_array_elements(goal->'groups') g where not sportmap.valid_running_group(g))
    and (select count(*)=count(distinct lower(g->>'id')) and count(*)=count(distinct lower(g->>'label'))
      from jsonb_array_elements(goal->'groups') g);
end
$$;

create function sportmap.running_assessment_matches(plan jsonb,assessment jsonb)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(assessment->>'sportId'='running' and assessment->>'disciplineId'='running'
    and assessment->>'formatId' in ('road','trail','track')
    and (plan->>'program'<>'trail' or assessment->>'formatId'='trail')
    and assessment->'metrics'='{}'::jsonb and assessment->>'requirement'='any'
    and assessment->>'purpose'=(case when plan->>'program' in ('interval','tempo') then 'practice' else 'social' end)
    and assessment->'context'=jsonb_build_object('session',plan->>'program','regroup',
      case when plan#>>'{goal,kind}'='groups' then 'groups' else plan#>>'{route,regroup}' end),false)
$$;

create function sportmap.valid_running_preset(plan jsonb,preset text)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(plan->>'program'=preset or preset='workout' and plan->>'program' in ('interval','tempo'),false)
$$;

create function sportmap.assert_running_assessment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  -- The compatible create RPC writes the brief and the assessment in separate
  -- statements. The committed row still needs a single consistent contract.
  if exists(select from sportmap.games g where g.id=new.id and g.brief?'running'
    and not sportmap.running_assessment_matches(g.brief->'running',g.sport_domain))
    then raise check_violation using message='Running schedule and discovery terms must agree'; end if;
  return null;
end
$$;
create constraint trigger assert_running_plan after insert or update of brief,sport_domain on sportmap.games
  deferrable initially deferred
  for each row when (new.sport_id='running' and new.brief?'running') execute function sportmap.assert_running_assessment();

create function sportmap.running_metrics_match(plan jsonb,metrics jsonb)
returns boolean language sql immutable set search_path='' as $$
  select exists (
    select from jsonb_array_elements(case when plan#>>'{goal,kind}'='groups' then plan#>'{goal,groups}'
      else jsonb_build_array(jsonb_build_object('pace',plan->'pace','distance',plan#>'{goal,distance}')) end) option
    where (not(metrics?'distanceKm') or (option#>>'{distance,short}')::numeric<=(metrics->>'distanceKm')::numeric*1000)
      and (not(metrics?'paceMin') or (option#>>'{pace,slow}')::numeric>=(metrics->>'paceMin')::numeric)
      and (not(metrics?'paceMax') or (option#>>'{pace,fast}')::numeric<=(metrics->>'paceMax')::numeric)
  )
$$;

revoke all on function sportmap.valid_integer_between(jsonb,integer,integer),sportmap.valid_outdoor_text(jsonb,integer,integer),
  sportmap.valid_outdoor_route(jsonb),sportmap.valid_running_pace(jsonb),sportmap.valid_running_distance(jsonb),
  sportmap.valid_running_group(jsonb),sportmap.valid_running_plan(jsonb),sportmap.running_assessment_matches(jsonb,jsonb),
  sportmap.valid_running_preset(jsonb,text),sportmap.assert_running_assessment(),sportmap.running_metrics_match(jsonb,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;

create or replace function sportmap.valid_session_brief(sport text,b jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 if b is null or jsonb_typeof(b)<>'object' then return false; end if;
 if b ? 'running' then
  if sport<>'running' or not sportmap.valid_running_plan(b->'running')
    or b?|array['distance_km','pace_min','pace_max','multiple_paces','duration'] then return false; end if;
  b:=b-'running';
 end if;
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
  if target_sport_id='running' then
    if not sportmap.valid_running_preset(game_brief->'running',preset) then return 'invalid_preset'; end if;
    if not sportmap.running_assessment_matches(game_brief->'running',game_domain) then return 'invalid_running'; end if;
  end if;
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

create or replace function sportmap.game_search_match_kind(sport text,candidate jsonb,criteria jsonb,legacy_level text default null,legacy_choices jsonb default '{}',legacy_brief jsonb default '{}')
returns text language plpgsql stable security definer set search_path='' as $$
declare
  filter jsonb:=criteria->'pickleball';
  plan jsonb:=legacy_brief->'pickleball';
  rule jsonb:=nullif(plan->'teamRule','null'::jsonb);
  score numeric;
begin
  if sport='running' and legacy_brief?'running' and criteria?'metrics' then
    if not sportmap.valid_game_search_criteria(criteria) or not sportmap.running_metrics_match(legacy_brief->'running',criteria->'metrics')
    then return null; end if;
    criteria:=criteria-'metrics';
  end if;
  if filter is not null then
    if not sportmap.valid_game_search_criteria(criteria) or plan is null or sport<>'pickleball'
      or filter?'ratingType' and filter->'ratingType' is distinct from plan->'ratingType'
      or filter?'program' and filter->'program' is distinct from plan->'program'
      or filter?'acceptsNr' and plan->'acceptsNr' is distinct from 'true'::jsonb
    then return null; end if;
    if filter?'playerRating' and rule is not null then
      score:=(filter->>'playerRating')::numeric;
      if score not between (rule->>'minimum')::numeric and (rule->>'maximum')::numeric then return null; end if;
    end if;
  end if;
  return sportmap.base_game_search_match_kind(sport,candidate,criteria-'pickleball',legacy_level,legacy_choices,legacy_brief);
end
$$;
notify pgrst,'reload schema';
