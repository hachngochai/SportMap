insert into sportmap.session_preset_catalog values
  ('basketball','pickup',1,'3v3','social'),
  ('basketball','recruit',1,'5v5','social'),
  ('basketball','skills',1,'3v3','practice');

create function sportmap.basketball_players_per_side(format_id text)
returns integer language sql immutable set search_path='' as $$
  select case format_id when '3v3' then 3 when '5v5' then 5 end
$$;

create function sportmap.valid_basketball_round(rule jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare target numeric;
begin
  if jsonb_typeof(rule) is distinct from 'object' or rule-array['kind','value']<>'{}' then return false; end if;
  if rule->>'kind'='host' then return rule->'value' is not distinct from 'null'::jsonb; end if;
  if not coalesce(rule->>'kind' in ('minutes','points'),false)
    or jsonb_typeof(rule->'value') is distinct from 'number' then return false; end if;
  target:=(rule->>'value')::numeric;
  return target=trunc(target) and target between 1 and (case when rule->>'kind'='points' then 100 else 120 end);
end
$$;

create function sportmap.valid_basketball_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  hoops numeric;
  choices jsonb:=plan->'preferences';
begin
  if jsonb_typeof(plan) is distinct from 'object' or octet_length(plan::text)>2200
    or plan-array['version','program','court','courts','hoops','access','environment','lights','intensity','newcomers',
      'ballProvider','ballSize','preferences','rotation','round']<>'{}'
    or plan->'version' is distinct from '1'::jsonb or not sportmap.valid_court_labels(plan->'courts')
    or jsonb_typeof(plan->'hoops') is distinct from 'number'
    or jsonb_typeof(plan->'newcomers') is distinct from 'boolean'
    or jsonb_typeof(choices) is distinct from 'array'
    or not coalesce(plan->>'program' in ('pickup','recruit','skills'),false)
    or not coalesce(plan->>'court' in ('half','full'),false)
    or not coalesce(plan->>'access' in ('public-shared','host-arranged','unknown'),false)
    or not coalesce(plan->>'environment' in ('outdoor','indoor','covered','unknown'),false)
    or not coalesce(plan->>'lights' in ('unknown','available','unavailable'),false)
    or not coalesce(plan->>'intensity' in ('light','steady','intense'),false)
    or not coalesce(plan->>'ballProvider' in ('host','bring','venue','unknown'),false)
    or jsonb_typeof(plan->'ballSize') is distinct from 'string'
    or not coalesce(plan->>'ballSize' in ('5','6','7','any'),false)
  then return false; end if;
  hoops:=(plan->>'hoops')::numeric;
  if hoops<>trunc(hoops) or hoops>32 or hoops<jsonb_array_length(plan->'courts')*(case when plan->>'court'='full' then 2 else 1 end)
    or jsonb_array_length(choices)>3
    or exists(select from jsonb_array_elements(choices) r where r not in ('"guard"'::jsonb,'"forward"'::jsonb,'"center"'::jsonb))
    or (select count(*)<>count(distinct r) from jsonb_array_elements(choices) r) then return false; end if;
  if plan->>'program'='skills' then
    return plan->'rotation' is not distinct from 'null'::jsonb and plan->'round' is not distinct from 'null'::jsonb;
  end if;
  return coalesce(plan->>'rotation' in ('even','winner-stays'),false) and sportmap.valid_basketball_round(plan->'round');
end
$$;

create function sportmap.valid_basketball_capacity(plan jsonb, format text, simultaneous integer)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(
    sportmap.basketball_players_per_side(format) is not null and simultaneous is not null
    and (plan->>'program'='skills' or (
      (format<>'5v5' or plan->>'court'='full')
      and simultaneous<=jsonb_array_length(plan->'courts')*2*sportmap.basketball_players_per_side(format))),
    false)
$$;

create or replace function sportmap.valid_session_brief(sport text,b jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 if b is null or jsonb_typeof(b)<>'object' then return false; end if;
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

alter function sportmap.assert_racket_capacity() rename to assert_court_capacity;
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

create function sportmap.clear_moved_basketball_court() returns trigger
language plpgsql set search_path='' as $$
begin
  new.brief:=jsonb_set(new.brief,'{basketball}',(new.brief->'basketball')||
    '{"access":"unknown","environment":"unknown","lights":"unknown"}'::jsonb);
  return new;
end
$$;
create trigger clear_moved_basketball_court before update of venue_id on sportmap.games
  for each row when (old.venue_id is distinct from new.venue_id and new.brief?'basketball')
  execute function sportmap.clear_moved_basketball_court();

-- An assessment edit in the same reschedule still uses the current court facts.
create or replace function public.sportmap_reschedule_game_v2(target_game_id text,expected_revision integer,target_venue_id text,local_start timestamp,game_domain jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare
  game sportmap.games%rowtype;
  result text;
begin
  if auth.uid() is null or not sportmap.aa_profile_policy() then return 'forbidden'; end if;
  select * into game from sportmap.games where id=target_game_id for update;
  if not found or game.host_user_id is distinct from auth.uid() then return 'forbidden'; end if;
  if game_domain is not null and game.game_choices?'format'
    and game.game_choices->>'format' is distinct from game_domain->>'formatId' then return 'invalid'; end if;
  result:=public.sportmap_reschedule_game_v2_aa(target_game_id,expected_revision,target_venue_id,local_start,game_domain);
  if result='rescheduled' and game.venue_id is distinct from target_venue_id and game.brief?'basketball'
    and game.sport_domain is distinct from game_domain then
    update sportmap.games g set brief=jsonb_set(g.brief,'{basketball}',(g.brief->'basketball')||
      '{"access":"unknown","environment":"unknown","lights":"unknown"}'::jsonb) where g.id=game.id;
  end if;
  return result;
end
$$;

revoke all on function sportmap.basketball_players_per_side(text),sportmap.valid_basketball_round(jsonb),
  sportmap.valid_basketball_plan(jsonb),sportmap.valid_basketball_capacity(jsonb,text,integer),sportmap.clear_moved_basketball_court()
  from public,anon,authenticated,sportmap_discovery_reader;
notify pgrst,'reload schema';
