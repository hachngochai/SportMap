insert into sportmap.session_preset_catalog values
  ('swimming','buddy',1,'freestyle','social'),
  ('swimming','technique',1,'freestyle','practice'),
  ('swimming','lane',1,'freestyle','practice');

create function sportmap.valid_swimming_pace(value jsonb)
returns boolean language sql immutable set search_path='' as $$
  select case when value='null'::jsonb then true
    when jsonb_typeof(value) is distinct from 'object' then false
    else value-array['fast','slow']='{}'::jsonb and sportmap.valid_integer_between(value->'fast',30,1800)
      and sportmap.valid_integer_between(value->'slow',30,1800) and value->'fast'<=value->'slow' end
$$;

create function sportmap.valid_swimming_lane_groups(groups jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(groups) is distinct from 'array' then return false; end if;
  return jsonb_array_length(groups) between 1 and 8 and not exists(
    select from jsonb_array_elements(groups) g where not coalesce(
      case when jsonb_typeof(g) is distinct from 'object' then false else
        g-array['id','label','pace','quota']='{}'::jsonb
        and g->>'id'~*'^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
        and sportmap.valid_outdoor_text(g->'label',48,2)
        and sportmap.valid_swimming_pace(g->'pace')
        and (g->'quota'='null'::jsonb or sportmap.valid_integer_between(g->'quota',1,40))
      end,false))
    and (select count(*)=count(distinct lower(g->>'id')) and count(*)=count(distinct lower(g->>'label'))
      from jsonb_array_elements(groups) g);
end
$$;

create function sportmap.valid_swimming_pool_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  program text:=plan->>'program';
  target jsonb:=plan->'target';
  access jsonb:=plan->'access';
  pass_fee jsonb:=plan->'monthlyFee';
begin
  if jsonb_typeof(plan) is distinct from 'object'
    or plan-array['version','mode','program','length','environment','poolHours','access','target','pace',
      'minimumContinuousMeters','sets','rest','ticket','monthlyFee','groups']<>'{}'::jsonb
    or plan->'version' is distinct from '1'::jsonb or plan->>'mode' is distinct from 'pool'
    or not coalesce(program in ('buddy','technique','lane'),false)
    or not coalesce(plan->>'environment' in ('indoor','outdoor','unknown'),false)
    or not coalesce(plan->>'ticket' in ('unknown','buy-at-pool','included'),false)
    or not coalesce(plan->'length'='null'::jsonb or sportmap.valid_integer_between(plan->'length',8,150),false)
    or not coalesce(plan->'minimumContinuousMeters'='null'::jsonb or sportmap.valid_integer_between(plan->'minimumContinuousMeters',25,50000),false)
    or not sportmap.valid_outdoor_text(plan->'poolHours',160)
    or not sportmap.valid_outdoor_text(plan->'sets',350,case when program='buddy' then 0 else 4 end)
    or not sportmap.valid_outdoor_text(plan->'rest',160)
    or not sportmap.valid_swimming_pace(plan->'pace')
    or jsonb_typeof(access) is distinct from 'object'
    or jsonb_typeof(target) is distinct from 'object'
  then return false; end if;

  if program='lane' then
    if plan->'pace' is distinct from 'null'::jsonb or not sportmap.valid_swimming_lane_groups(plan->'groups') then return false; end if;
  elsif plan->'groups' is distinct from '[]'::jsonb then return false;
  end if;

  if access->>'kind'='host-reserved' then
    if access-array['kind','lanes']<>'{}'::jsonb or jsonb_typeof(access->'lanes') is distinct from 'array' then return false; end if;
    if jsonb_array_length(access->'lanes') not between 1 and 8
      or exists(select from jsonb_array_elements(access->'lanes') lane where not sportmap.valid_outdoor_text(lane,48,1))
      or (select count(*)<>count(distinct lower(lane)) from jsonb_array_elements_text(access->'lanes') lane)
    then return false; end if;
  elsif not coalesce(access->>'kind' in ('unknown','public-shared'),false) or access-'kind'<>'{}'::jsonb then return false;
  end if;

  if pass_fee is distinct from 'null'::jsonb then
    if jsonb_typeof(pass_fee) is distinct from 'object' then return false; end if;
    if pass_fee->>'kind'='amount' then
      if pass_fee-array['kind','minor']<>'{}'::jsonb or not sportmap.valid_integer_between(pass_fee->'minor',1,5000000)
        then return false; end if;
    elsif pass_fee->>'kind' is distinct from 'none' or pass_fee-'kind'<>'{}'::jsonb then return false;
    end if;
  end if;
  return case target->>'kind'
    when 'distance' then target-array['kind','meters']='{}'::jsonb and sportmap.valid_integer_between(target->'meters',25,50000)
    when 'duration' then target-array['kind','minutes']='{}'::jsonb and sportmap.valid_integer_between(target->'minutes',10,300)
    else false end;
end
$$;

create function sportmap.pool_assessment(plan jsonb,format text)
returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('version',1,'sportId','swimming','disciplineId','swimming','formatId',format,
    'purpose',case when plan->>'program'='buddy' then 'social' else 'practice' end,
    'requirement','any','metrics','{}'::jsonb,'context','{"environment":"pool"}'::jsonb)
$$;

create function sportmap.swimming_assessment_matches(plan jsonb,assessment jsonb)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(assessment->>'formatId' in ('freestyle','breaststroke','backstroke','butterfly','mixed')
    and assessment=sportmap.pool_assessment(plan,assessment->>'formatId'),false)
$$;

create function sportmap.assert_swimming_pool_assessment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from sportmap.games g where g.id=new.id and g.brief?'swimming'
    and not sportmap.swimming_assessment_matches(g.brief->'swimming',g.sport_domain))
  then raise check_violation using message='Swimming plan and discovery terms must agree'; end if;
  return null;
end
$$;
create constraint trigger swimming_pool_assessment after insert or update of brief,sport_domain on sportmap.games
  deferrable initially deferred
  for each row when(new.sport_id='swimming' and new.brief?'swimming') execute function sportmap.assert_swimming_pool_assessment();

create function sportmap.protect_swimming_place_terms() returns trigger
language plpgsql set search_path='' as $$
declare next_plan jsonb:=new.brief->'swimming';
begin
  if tg_op='INSERT' then
    if new.sport_domain#>>'{context,environment}'='open-water' then
      raise check_violation using message='Open-water sessions are informational';
    end if;
    return new;
  end if;
  if new.sport_domain#>>'{context,environment}'='open-water'
    and old.sport_domain#>>'{context,environment}' is distinct from 'open-water' then
    raise check_violation using message='Open-water sessions are informational';
  end if;
  if next_plan is null then return new; end if;
  if new.venue_id is distinct from old.venue_id then
    next_plan:=next_plan||'{"length":null,"environment":"unknown","poolHours":"","access":{"kind":"unknown"},"ticket":"unknown","monthlyFee":null}'::jsonb;
  elsif new.starts_at is distinct from old.starts_at and next_plan#>>'{access,kind}'='host-reserved' then
    next_plan:=next_plan||'{"access":{"kind":"unknown"},"poolHours":""}'::jsonb;
  end if;
  new.brief:=jsonb_set(new.brief,'{swimming}',next_plan);
  return new;
end
$$;
create trigger swimming_pool_place before insert or update of venue_id,starts_at,sport_domain on sportmap.games
  for each row when(new.sport_id='swimming') execute function sportmap.protect_swimming_place_terms();

create or replace function sportmap.session_activity_groups(g sportmap.games)
returns jsonb language sql immutable set search_path='' as $$
  select case when g.brief#>>'{running,goal,kind}'='groups' then g.brief#>'{running,goal,groups}'
    when g.brief#>>'{cycling,speed,kind}'='groups' then g.brief#>'{cycling,speed,groups}'
    when g.brief#>>'{swimming,program}'='lane' then g.brief#>'{swimming,groups}' end
$$;

create function sportmap.swimming_metrics_match(plan jsonb,metrics jsonb)
returns boolean language sql immutable set search_path='' as $$
  select
    (not(metrics?'distanceM') or (plan#>>'{target,meters}')::numeric<=(metrics->>'distanceM')::numeric)
    and (not(metrics?|array['swimPaceMin','swimPaceMax']) or exists(
      select from jsonb_array_elements(case when plan->>'program'='lane' then plan->'groups'
        else jsonb_build_array(jsonb_build_object('pace',plan->'pace')) end) choice
      where (not(metrics?'swimPaceMin') or (choice#>>'{pace,slow}')::numeric>=(metrics->>'swimPaceMin')::numeric)
       and (not(metrics?'swimPaceMax') or (choice#>>'{pace,fast}')::numeric<=(metrics->>'swimPaceMax')::numeric)
    ))
$$;

alter function sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) rename to game_search_match_through_cycling;
create function sportmap.game_search_match_kind(sport text,candidate jsonb,criteria jsonb,legacy_level text default null,
  legacy_choices jsonb default '{}',legacy_brief jsonb default '{}')
returns text language plpgsql stable security definer set search_path='' as $$
begin
  if sport='swimming' and legacy_brief?'swimming' and criteria?'metrics' then
    if not sportmap.valid_game_search_criteria(criteria) or
      not coalesce(sportmap.swimming_metrics_match(legacy_brief->'swimming',criteria->'metrics'),false) then return null; end if;
    criteria:=criteria-'metrics';
  end if;
  return sportmap.game_search_match_through_cycling(sport,candidate,criteria,legacy_level,legacy_choices,legacy_brief);
end
$$;

revoke all on function sportmap.valid_swimming_pace(jsonb),sportmap.valid_swimming_lane_groups(jsonb),sportmap.valid_swimming_pool_plan(jsonb),
  sportmap.pool_assessment(jsonb,text),sportmap.swimming_assessment_matches(jsonb,jsonb),sportmap.assert_swimming_pool_assessment(),
  sportmap.protect_swimming_place_terms(),sportmap.swimming_metrics_match(jsonb,jsonb),sportmap.game_search_match_through_cycling(text,jsonb,jsonb,text,jsonb,jsonb),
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
 if b ? 'swimming' then
  if sport<>'swimming' or not sportmap.valid_swimming_pool_plan(b->'swimming') or b?|array['duration','booking'] then return false; end if;
  b:=b-'swimming';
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
  rename to create_preset_through_cycling;

create function public.sportmap_create_preset_session(
  request_id uuid, target_country text, target_sport_id text, location jsonb, local_start timestamp,
  slots integer, game_level text, game_choices jsonb, game_description text, game_brief jsonb, source_intent uuid,
  game_domain jsonb, goalkeepers integer, outfield_players integer, capacity jsonb, offline_guests jsonb,
  preset text, preset_version integer, game_name text
) returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when target_sport_id='swimming' and (game_brief#>>'{swimming,program}' is distinct from preset or preset is null) then 'invalid_preset'
    when target_sport_id='swimming' and not sportmap.swimming_assessment_matches(game_brief->'swimming',game_domain) then 'invalid_swimming'
    else sportmap.create_preset_through_cycling(request_id,target_country,target_sport_id,location,local_start,
      slots,game_level,game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players,
      capacity,offline_guests,preset,preset_version,game_name) end
$$;

create table sportmap.pool_depth_evidence (
  venue_id text not null references sportmap.venues on delete cascade,
  length_m integer not null check(length_m between 8 and 150),
  minimum_cm integer not null check(minimum_cm between 20 and 1000),
  maximum_cm integer not null check(maximum_cm between minimum_cm and 1000),
  source_url text not null check(char_length(source_url)<=400 and
    source_url~*'^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?([/?#][^[:space:]\\]*)?$'),
  verified_at timestamptz not null,
  primary key(venue_id,length_m)
);
alter table sportmap.pool_depth_evidence enable row level security;
revoke all on sportmap.pool_depth_evidence from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.verified_pool_depth(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('minimumCm',d.minimum_cm,'maximumCm',d.maximum_cm,'source',d.source_url,
    'verifiedOn',to_char(d.verified_at at time zone c.time_zone,'YYYY-MM-DD'))
  from sportmap.games g
  join sportmap.venues v on v.id=g.venue_id and v.is_public and v.session_kind is null
  join sportmap.venue_sports s on s.venue_id=v.id and s.sport_id='swimming'
  join sportmap.cities c on c.id=v.city_id
  join sportmap.pool_depth_evidence d on d.venue_id=v.id and d.verified_at<=now()
    and d.length_m=(g.brief#>>'{swimming,length}')::integer
  where g.id=target_game and g.sport_id='swimming' and g.status in ('open','closed','cancelled')
$$;

revoke all on function sportmap.verified_pool_depth(text),
  sportmap.create_preset_through_cycling(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text),
  public.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.verified_pool_depth(text) to sportmap_discovery_reader;
grant execute on function public.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
  to authenticated;
notify pgrst,'reload schema';
