insert into sportmap.session_preset_catalog values
  ('pickleball','social-rotation',1,'doubles','social'),
  ('pickleball','fixed-pair',1,'doubles','competition'),
  ('pickleball','drills',1,'doubles','practice'),
  ('pickleball','singles',1,'singles','social');

create function sportmap.valid_court_labels(courts jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(courts) is distinct from 'array' then return false; end if;
  if jsonb_array_length(courts) not between 1 and 16 then return false; end if;
  return not exists(select from jsonb_array_elements(courts) c
    where jsonb_typeof(c)<>'string' or char_length(c#>>'{}')>24 or c#>>'{}'<>btrim(c#>>'{}')
      or c#>>'{}' ~ '[[:cntrl:]]' or not sportmap.valid_game_description(c#>>'{}'))
    and not exists(select from jsonb_array_elements_text(courts) c where c<>'' group by lower(c) having count(*)>1);
end
$$;

create function sportmap.valid_pickleball_team_rule(rule jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  minimum numeric;
  maximum numeric;
  team_maximum numeric;
  multiplier integer;
begin
  if jsonb_typeof(rule) is distinct from 'object'
    or rule-array['mode','minimum','maximum','teamMeasure','teamMaximum']<>'{}'
    or rule->>'mode' is distinct from 'host-review'
    or not coalesce(rule->>'teamMeasure' in ('sum','average'),false)
    or jsonb_typeof(rule->'minimum') is distinct from 'number'
    or jsonb_typeof(rule->'maximum') is distinct from 'number'
    or jsonb_typeof(rule->'teamMaximum') is distinct from 'number' then return false; end if;
  minimum:=(rule->>'minimum')::numeric;
  maximum:=(rule->>'maximum')::numeric;
  team_maximum:=(rule->>'teamMaximum')::numeric;
  multiplier:=case when rule->>'teamMeasure'='sum' then 2 else 1 end;
  return minimum between 2000 and maximum and maximum<=8000 and team_maximum between minimum*multiplier and maximum*multiplier
    and minimum=trunc(minimum) and maximum=trunc(maximum) and team_maximum=trunc(team_maximum);
end
$$;

create function sportmap.valid_pickleball_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(plan) is distinct from 'object' or octet_length(plan::text)>2200
    or plan-array['version','courts','mode','cover','program','equipment','scoring','changeEnds','partial','acceptsNr','ratingType','teamRule']<>'{}'
    or plan->'version' is distinct from '1'::jsonb or not sportmap.valid_court_labels(plan->'courts')
    or jsonb_typeof(plan->'partial') is distinct from 'boolean' or jsonb_typeof(plan->'acceptsNr') is distinct from 'boolean'
    or not coalesce(plan->>'mode' in ('singles','fixed','rotation'),false)
    or not coalesce(plan->>'cover' in ('unknown','indoor','covered','outdoor'),false)
    or not coalesce(plan->>'program' in ('social','dink','drop','serve','match'),false)
    or not coalesce(plan->>'equipment' in ('bring','borrow','see-venue'),false)
    or not coalesce(plan->>'scoring' in ('host-rule-v1','11-win-two-v1','15-win-two-v1'),false)
    or not coalesce(plan->>'changeEnds' in ('after-game','mid-game','host-rule'),false)
    or not coalesce(plan->>'ratingType' in ('singles','gender-doubles','mixed-doubles'),false)
  then return false; end if;
  return (plan->>'ratingType'='singles')=(plan->>'mode'='singles')
    and coalesce(plan->'teamRule'='null'::jsonb or (plan->>'mode'='fixed' and sportmap.valid_pickleball_team_rule(plan->'teamRule')),false);
end
$$;

create function sportmap.session_court_plan(g sportmap.games)
returns jsonb language sql stable set search_path='' as $$
  select case when g.sport_id in ('badminton','pickleball') then g.brief->g.sport_id end
$$;

alter function sportmap.assert_badminton_capacity() rename to assert_racket_capacity;
create or replace function sportmap.assert_racket_capacity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  plan jsonb;
  slot_limit integer;
  format text;
  sport text;
begin
  select sportmap.session_court_plan(g),g.sport_domain->>'formatId',c.simultaneous,g.sport_id into plan,format,slot_limit,sport
  from sportmap.games g left join sportmap.session_capacity c on c.game_id=g.id
  where g.id=case when tg_table_name='games' then (to_jsonb(new)->>'id') else coalesce(to_jsonb(new),to_jsonb(old))->>'game_id' end;
  if plan is not null and (slot_limit is null or slot_limit>sportmap.badminton_plan_limit(plan,format)) then
    raise check_violation using message=initcap(sport)||' court capacity does not match the session format';
  end if;
  return null;
end
$$;
revoke all on function sportmap.valid_court_labels(jsonb),sportmap.valid_pickleball_team_rule(jsonb),
  sportmap.valid_pickleball_plan(jsonb),sportmap.session_court_plan(sportmap.games),sportmap.assert_racket_capacity()
  from public,anon,authenticated,sportmap_discovery_reader;

create or replace function sportmap.valid_session_brief(sport text,b jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 if b is null or jsonb_typeof(b)<>'object' then return false; end if;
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
notify pgrst,'reload schema';
