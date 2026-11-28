insert into sportmap.session_preset_catalog values
  ('tennis','singles',1,'singles','social'),
  ('tennis','fill-fourth',1,'doubles','social'),
  ('tennis','rally',1,'singles','practice'),
  ('tennis','fixed-pair',1,'doubles','competition');

create function sportmap.valid_tennis_score(rule jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(rule) is distinct from 'object'
    or rule-array['version','maxSets','deuce','atSixAll','finalSet']<>'{}'
    or rule->'version' is distinct from '1'::jsonb
    or not coalesce(rule->'maxSets' in ('1'::jsonb,'3'::jsonb,'5'::jsonb),false)
    or not coalesce(rule->>'deuce' in ('advantage','no-ad'),false)
    or not coalesce(rule->>'atSixAll' in ('tiebreak','continue'),false)
    or not coalesce(rule->>'finalSet' in ('set','match-tiebreak'),false)
  then return false; end if;
  return rule->'maxSets'<>'1'::jsonb or rule->>'finalSet'='set';
end
$$;

create function sportmap.valid_tennis_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  description jsonb:=plan->'clubDescription';
  rule jsonb:=plan->'scoring';
  parts jsonb:=plan->'feeParts';
begin
  if jsonb_typeof(plan) is distinct from 'object' or octet_length(plan::text)>2200
    or plan-array['version','mode','courts','program','recruitment','shelter','lights','balls','feeParts','clubDescription','scoring']<>'{}'
    or plan->'version' is distinct from '1'::jsonb or not sportmap.valid_court_labels(plan->'courts')
    or not coalesce(plan->>'mode' in ('singles','fixed','rotation'),false)
    or not coalesce(plan->>'program' in ('rally','serve','match'),false)
    or not coalesce(plan->>'recruitment' in ('open','fill-fourth'),false)
    or not coalesce(plan->>'shelter' in ('unknown','indoor','covered','outdoor'),false)
    or not coalesce(plan->>'lights' in ('unknown','available','unavailable'),false)
    or not coalesce(plan->>'balls' in ('host','bring','club','unspecified'),false)
    or jsonb_typeof(parts) is distinct from 'array'
  then return false; end if;
  if plan->>'recruitment'='fill-fourth' and (plan->>'mode'='singles' or jsonb_array_length(plan->'courts')<>1) then return false; end if;
  if jsonb_array_length(parts)>3 or exists(select from jsonb_array_elements(parts) f where
    f not in ('"court"'::jsonb,'"balls"'::jsonb,'"lighting"'::jsonb))
    or (select count(*)<>count(distinct f) from jsonb_array_elements(parts) f) then return false; end if;
  if description is distinct from 'null'::jsonb then
    if jsonb_typeof(description) is distinct from 'object' or description-array['source','version','label']<>'{}'
      or not(description ?& array['source','version','label'])
      or exists(select from jsonb_each(description) a where
        jsonb_typeof(a.value)<>'string' or a.value#>>'{}'<>btrim(a.value#>>'{}')
        or a.value#>>'{}' ~ '[[:cntrl:]]' or not sportmap.valid_game_description(a.value#>>'{}'))
      or char_length(description->>'source') not between 2 and 50
      or char_length(description->>'version') not between 1 and 24
      or char_length(description->>'label') not between 2 and 80 then return false; end if;
  end if;
  return case when plan->>'program'='match' then sportmap.valid_tennis_score(rule) else rule is not distinct from 'null'::jsonb end;
end
$$;

create or replace function sportmap.valid_session_brief(sport text,b jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 if b is null or jsonb_typeof(b)<>'object' then return false; end if;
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

create or replace function sportmap.session_court_plan(g sportmap.games)
returns jsonb language sql stable set search_path='' as $$
  select case when g.sport_id in ('badminton','pickleball','tennis') then g.brief->g.sport_id end
$$;

create function sportmap.valid_tennis_fourth_signup(slots integer,plan jsonb,guests jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if slots is distinct from 1 or not sportmap.valid_session_capacity(plan)
    or jsonb_typeof(guests) is distinct from 'array' then return false; end if;
  return plan->'participantLimit'='4'::jsonb and plan->'simultaneous'='4'::jsonb
    and jsonb_array_length(guests)+(plan->>'hostPlays')::boolean::integer=3;
end
$$;

-- The original lock and receipt remain authoritative for session creation.
create or replace function public.sportmap_create_session_v2(
  request_id uuid,target_country text,target_sport_id text,location jsonb,local_start timestamp,
  slots integer,game_level text,game_choices jsonb,game_description text,game_brief jsonb,source_intent uuid,
  game_domain jsonb,goalkeepers integer,outfield_players integer,capacity jsonb,offline_guests jsonb
) returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when not sportmap.pickleball_allows_guest(game_brief) and offline_guests<>'[]'::jsonb then 'invalid_capacity'
    when game_brief->'tennis'->>'recruitment'='fill-fourth'
      and not sportmap.valid_tennis_fourth_signup(slots,capacity,offline_guests) then 'invalid_tennis_slots'
    else sportmap.create_session_without_rating(request_id,target_country,target_sport_id,location,local_start,slots,game_level,
      game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players,capacity,offline_guests) end
$$;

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

create or replace function sportmap.assert_racket_capacity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  plan jsonb;
  slot_limit integer;
  player_limit integer;
  format text;
  sport text;
begin
  select sportmap.session_court_plan(g),g.sport_domain->>'formatId',c.simultaneous,c.participant_limit,g.sport_id
    into plan,format,slot_limit,player_limit,sport
  from sportmap.games g left join sportmap.session_capacity c on c.game_id=g.id
  where g.id=case when tg_table_name='games' then (to_jsonb(new)->>'id') else coalesce(to_jsonb(new),to_jsonb(old))->>'game_id' end;
  if plan is not null and (slot_limit is null or slot_limit>sportmap.badminton_plan_limit(plan,format)
    or sport='tennis' and plan->>'recruitment'='fill-fourth' and (player_limit<>4 or slot_limit<>4)) then
    raise check_violation using message=initcap(sport)||' court capacity does not match the session format';
  end if;
  return null;
end
$$;

drop trigger badminton_capacity_plan on sportmap.session_capacity;
create constraint trigger racket_capacity_plan after insert or update of simultaneous,participant_limit or delete on sportmap.session_capacity
deferrable initially deferred for each row execute function sportmap.assert_racket_capacity();

-- Court surfaces are operator-verified catalog facts. Hosts may describe
-- shelter, light and equipment in a game, but cannot publish a surface source.
create table sportmap.verified_tennis_courts (
  venue_id text not null references sportmap.venues on delete cascade,
  court_label text not null check(char_length(court_label)<=24 and court_label=btrim(court_label)
    and court_label !~ '[[:cntrl:]]' and sportmap.valid_game_description(court_label)),
  surface text not null check(surface in ('hard','clay','grass','synthetic')),
  source_url text not null check(char_length(source_url)<=500 and source_url ~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+/'
    and source_url !~ '[[:space:]@]'),
  version integer not null check(version>0),
  verified_at timestamptz not null default clock_timestamp() check(isfinite(verified_at)),
  primary key(venue_id,court_label)
);
create unique index verified_tennis_court_label_idx on sportmap.verified_tennis_courts(venue_id,lower(court_label));
alter table sportmap.verified_tennis_courts enable row level security;
revoke all on sportmap.verified_tennis_courts from public,anon,authenticated,sportmap_discovery_reader;
grant select on sportmap.verified_tennis_courts to sportmap_discovery_reader;
create policy read_verified_tennis_courts on sportmap.verified_tennis_courts for select to sportmap_discovery_reader using(
  exists(select from sportmap.venues v join sportmap.venue_sports vs on vs.venue_id=v.id
    where v.id=verified_tennis_courts.venue_id and v.is_public and vs.sport_id='tennis')
);

revoke all on function sportmap.valid_tennis_score(jsonb),sportmap.valid_tennis_plan(jsonb),
  sportmap.valid_tennis_fourth_signup(integer,jsonb,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;
notify pgrst,'reload schema';
