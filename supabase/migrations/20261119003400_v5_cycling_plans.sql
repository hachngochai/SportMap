insert into sportmap.session_preset_catalog values
  ('cycling','social',1,'road','social'),
  ('cycling','road',1,'road','social'),
  ('cycling','gravel',1,'gravel','social'),
  ('cycling','mtb',1,'mtb','social');

create function sportmap.valid_ride_speed_range(r jsonb)
returns boolean language sql immutable set search_path='' as $$
  select case when jsonb_typeof(r) is distinct from 'object' then false
    else r-array['low','high']='{}'::jsonb
      and sportmap.valid_integer_between(r->'low',50,800)
      and sportmap.valid_integer_between(r->'high',50,800) and r->'low'<=r->'high' end
$$;

create function sportmap.valid_ride_speed(speed jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  kind text:=speed->>'kind';
  groups jsonb:=speed->'groups';
begin
  if speed='null'::jsonb then return true; end if;
  if jsonb_typeof(speed) is distinct from 'object'
    or not coalesce(speed->>'basis' in ('rolling','moving-average'),false) then return false; end if;
  if kind='range' then
    return speed-array['kind','basis','range']='{}'::jsonb and sportmap.valid_ride_speed_range(speed->'range');
  end if;
  if kind is distinct from 'groups' or speed-array['kind','basis','groups']<>'{}'::jsonb
    or jsonb_typeof(groups) is distinct from 'array' then return false; end if;
  return jsonb_array_length(groups) between 2 and 6
    and not exists(select from jsonb_array_elements(groups) g where not coalesce(
      case when jsonb_typeof(g) is distinct from 'object' then false else
        g-array['id','label','range','distanceMeters','lead','quota']='{}'::jsonb
        and g->>'id'~*'^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
        and sportmap.valid_outdoor_text(g->'label',48,2) and sportmap.valid_outdoor_text(g->'lead',80)
        and sportmap.valid_ride_speed_range(g->'range')
        and (g->'distanceMeters'='null'::jsonb or sportmap.valid_integer_between(g->'distanceMeters',1000,1000000))
        and (g->'quota'='null'::jsonb or sportmap.valid_integer_between(g->'quota',1,100))
      end,false))
    and (select count(*)=count(distinct lower(g->>'id')) and count(*)=count(distinct lower(g->>'label'))
      from jsonb_array_elements(groups) g);
end
$$;

create function sportmap.valid_ride_options(value jsonb,allowed text[],minimum integer)
returns boolean language sql immutable set search_path='' as $$
  select case when jsonb_typeof(value) is distinct from 'array' then false else
    jsonb_array_length(value) between minimum and cardinality(allowed)
    and (select count(*)=count(distinct item) and coalesce(bool_and(item=any(allowed)),true) from jsonb_array_elements_text(value) item)
  end
$$;

create function sportmap.valid_cycling_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  waypoint jsonb:=plan->'waypoint';
  rental jsonb:=plan->'rental';
  elevation jsonb:=plan->'elevation';
  shape text:=plan#>>'{route,shape}';
begin
  if jsonb_typeof(plan) is distinct from 'object'
    or plan-array['version','program','route','distanceMeters','expectedMinutes','speed','bikes','electric','terrain',
      'technical','elevation','rest','returnTrip','waypoint','gear','support','firstGroupRide','feeIncludes','rental']<>'{}'::jsonb
    or plan->'version' is distinct from '1'::jsonb
    or not coalesce(plan->>'program' in ('social','road','gravel','mtb'),false)
    or not coalesce(plan->>'electric' in ('allowed','host-review','excluded'),false)
    or not coalesce(plan->>'terrain' in ('flat','hills','mixed','unknown'),false)
    or not coalesce(plan->>'support' in ('self','peer-repair','support-vehicle'),false)
    or jsonb_typeof(plan->'firstGroupRide') is distinct from 'boolean'
    or not coalesce(plan->'technical'='null'::jsonb or plan->>'technical' in ('smooth','uneven','technical'),false)
    or not sportmap.valid_outdoor_route(plan->'route')
    or not sportmap.valid_integer_between(plan->'distanceMeters',1000,1000000)
    or not sportmap.valid_integer_between(plan->'expectedMinutes',10,1440)
    or not sportmap.valid_ride_speed(plan->'speed')
    or not sportmap.valid_ride_options(plan->'bikes',array['road','hybrid','gravel','mtb'],1)
    or not sportmap.valid_ride_options(plan->'gear',array['helmet','lights','water','repair-kit'],0)
    or not sportmap.valid_outdoor_text(plan->'feeIncludes',180)
    or not sportmap.valid_outdoor_text(plan->'rest',180)
    or not sportmap.valid_outdoor_text(plan->'returnTrip',case when shape='one-way' then 200 else 0 end,
      case when shape='one-way' then 3 else 0 end)
  then return false; end if;
  if waypoint is distinct from 'null'::jsonb then
    if jsonb_typeof(waypoint) is distinct from 'object' or waypoint-array['label','afterStartMinutes']<>'{}'::jsonb
      or not sportmap.valid_outdoor_text(waypoint->'label',160,2)
      or not sportmap.valid_integer_between(waypoint->'afterStartMinutes',1,1439)
      or waypoint->'afterStartMinutes'>=plan->'expectedMinutes' then return false; end if;
  end if;
  if elevation is distinct from 'null'::jsonb and (
    jsonb_typeof(elevation) is distinct from 'object' or elevation-array['meters','source']<>'{}'::jsonb
    or not sportmap.valid_integer_between(elevation->'meters',0,18000) or not sportmap.valid_outdoor_text(elevation->'source',160,3)
  ) then return false; end if;
  if rental is distinct from 'null'::jsonb then
    return coalesce(jsonb_typeof(rental)='object' and rental-array['name','link','advance']='{}'::jsonb
      and sportmap.valid_outdoor_text(rental->'name',100,2) and sportmap.valid_outdoor_text(rental->'advance',160)
      and jsonb_typeof(rental->'link')='string' and char_length(rental->>'link')<=400
      and rental->>'link'~*'^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?([/?#][^[:space:]\\]*)?$',false);
  end if;
  return true;
end
$$;

create function sportmap.ride_assessment(plan jsonb,format text)
returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('version',1,'sportId','cycling','disciplineId','cycling','formatId',format,
    'purpose','social','requirement','any','metrics','{}'::jsonb,'context',jsonb_strip_nulls(jsonb_build_object(
      'regroup',plan#>>'{route,regroup}','terrain',nullif(plan->>'terrain','unknown'))))
$$;

create function sportmap.cycling_assessment_matches(plan jsonb,assessment jsonb)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(assessment->>'formatId' in ('road','gravel','mtb')
    and (plan->>'program'='social' or plan->>'program'=assessment->>'formatId')
    and (plan->'technical'='null'::jsonb)=(assessment->>'formatId'='road')
    and assessment=sportmap.ride_assessment(plan,assessment->>'formatId'),false)
$$;

create function sportmap.assert_cycling_assessment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from sportmap.games g where g.id=new.id and g.brief?'cycling'
    and not sportmap.cycling_assessment_matches(g.brief->'cycling',g.sport_domain))
  then raise check_violation using message='Cycling route and discovery terms must agree'; end if;
  return null;
end
$$;
create constraint trigger assert_cycling_plan after insert or update of brief,sport_domain on sportmap.games
  deferrable initially deferred
  for each row when (new.sport_id='cycling' and new.brief?'cycling') execute function sportmap.assert_cycling_assessment();

create or replace function sportmap.session_activity_groups(g sportmap.games)
returns jsonb language sql immutable set search_path='' as $$
  select case when g.brief#>>'{running,goal,kind}'='groups' then g.brief#>'{running,goal,groups}'
    when g.brief#>>'{cycling,speed,kind}'='groups' then g.brief#>'{cycling,speed,groups}' end
$$;

create function sportmap.cycling_metrics_match(plan jsonb,metrics jsonb)
returns boolean language sql immutable set search_path='' as $$
  select exists(
    select from jsonb_array_elements(case when plan#>>'{speed,kind}'='groups' then plan#>'{speed,groups}' else
      jsonb_build_array(jsonb_build_object('distanceMeters',plan->'distanceMeters','range',plan#>'{speed,range}')) end) choice
    where (not(metrics?'distanceKm') or coalesce((choice->>'distanceMeters')::numeric,(plan->>'distanceMeters')::numeric)
      <=(metrics->>'distanceKm')::numeric*1000)
    and (not(metrics?'speedMin') or (choice#>>'{range,high}')::numeric>=(metrics->>'speedMin')::numeric*10)
    and (not(metrics?'speedMax') or (choice#>>'{range,low}')::numeric<=(metrics->>'speedMax')::numeric*10)
  )
$$;

alter function sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) rename to game_search_match_through_running;
create function sportmap.game_search_match_kind(sport text,candidate jsonb,criteria jsonb,legacy_level text default null,
  legacy_choices jsonb default '{}',legacy_brief jsonb default '{}')
returns text language plpgsql stable security definer set search_path='' as $$
declare
  plan jsonb:=legacy_brief->'cycling';
  bike text:=criteria#>>'{context,bike}';
begin
  if sport='cycling' and plan is not null and (criteria?'metrics' or bike is not null) then
    if not sportmap.valid_game_search_criteria(criteria)
      or criteria?'metrics' and not sportmap.cycling_metrics_match(plan,criteria->'metrics')
      or bike is not null and not(plan->'bikes'?bike) then return null; end if;
    criteria:=(criteria-'metrics')#-'{context,bike}';
  end if;
  return sportmap.game_search_match_through_running(sport,candidate,criteria,legacy_level,legacy_choices,legacy_brief);
end
$$;

revoke all on function sportmap.valid_ride_speed_range(jsonb),sportmap.valid_ride_speed(jsonb),sportmap.valid_ride_options(jsonb,text[],integer),
  sportmap.valid_cycling_plan(jsonb),sportmap.ride_assessment(jsonb,text),sportmap.cycling_assessment_matches(jsonb,jsonb),
  sportmap.assert_cycling_assessment(),sportmap.cycling_metrics_match(jsonb,jsonb),sportmap.game_search_match_through_running(text,jsonb,jsonb,text,jsonb,jsonb),
  sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) to sportmap_discovery_reader;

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
 if b ? 'cycling' then
  if sport<>'cycling' or not sportmap.valid_cycling_plan(b->'cycling')
    or b?|array['distance_km','speed_min','speed_max','regroup','duration'] then return false; end if;
  b:=b-'cycling';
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

alter function public.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
  set schema sportmap;
alter function sportmap.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
  rename to create_preset_through_running;

create function public.sportmap_create_preset_session(
  request_id uuid, target_country text, target_sport_id text, location jsonb, local_start timestamp,
  slots integer, game_level text, game_choices jsonb, game_description text, game_brief jsonb, source_intent uuid,
  game_domain jsonb, goalkeepers integer, outfield_players integer, capacity jsonb, offline_guests jsonb,
  preset text, preset_version integer, game_name text
) returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when target_sport_id='cycling' and (game_brief#>>'{cycling,program}' is distinct from preset or preset is null) then 'invalid_preset'
    when target_sport_id='cycling' and not sportmap.cycling_assessment_matches(game_brief->'cycling',game_domain) then 'invalid_cycling'
    else sportmap.create_preset_through_running(request_id,target_country,target_sport_id,location,local_start,
      slots,game_level,game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players,
      capacity,offline_guests,preset,preset_version,game_name) end
$$;

revoke all on function sportmap.create_preset_through_running(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text),
  public.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
  to authenticated;

notify pgrst,'reload schema';
