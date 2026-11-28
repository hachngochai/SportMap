-- The existing criteria are still evaluated before the query's sort and limit.
-- V5's scoped declarations only match rows with a V5 pickleball plan.
alter function sportmap.valid_game_search_criteria(jsonb) rename to valid_base_game_search_criteria;
alter function sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) rename to base_game_search_match_kind;
revoke all on function sportmap.base_game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.valid_game_search_criteria(criteria jsonb) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare
  filter jsonb:=criteria->'pickleball';
  score numeric;
  format text;
begin
  if not sportmap.valid_base_game_search_criteria(criteria-'pickleball') then return false; end if;
  if filter is null then return true; end if;
  if criteria->>'sportId' is distinct from 'pickleball' or criteria->'level'->>'systemId'='dupr.entered'
    or jsonb_typeof(filter) is distinct from 'object'
    or filter-array['ratingType','playerRating','program','acceptsNr']<>'{}'
    or not(filter ?| array['ratingType','program','acceptsNr']) then return false; end if;
  if filter?'ratingType' then
    if not coalesce(filter->>'ratingType' in ('singles','gender-doubles','mixed-doubles'),false) then return false; end if;
    format:=case when filter->>'ratingType'='singles' then 'singles' else 'doubles' end;
    if criteria?'formatIds' and not criteria->'formatIds' @> to_jsonb(array[format]) then return false; end if;
  end if;
  if filter?'playerRating' then
    if not(filter?'ratingType') or jsonb_typeof(filter->'playerRating') is distinct from 'number' then return false; end if;
    score:=(filter->>'playerRating')::numeric;
    if score not between 2000 and 8000 or score<>trunc(score) then return false; end if;
  end if;
  if filter?'program' and not coalesce(filter->>'program' in ('social','dink','drop','serve','match'),false) then return false; end if;
  return not(filter?'acceptsNr') or filter->'acceptsNr'='true'::jsonb;
end
$$;

create function sportmap.game_search_match_kind(sport text,candidate jsonb,criteria jsonb,legacy_level text default null,legacy_choices jsonb default '{}',legacy_brief jsonb default '{}')
returns text language plpgsql stable security definer set search_path='' as $$
declare
  filter jsonb:=criteria->'pickleball';
  plan jsonb:=legacy_brief->'pickleball';
  rule jsonb:=nullif(plan->'teamRule','null'::jsonb);
  score numeric;
begin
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
revoke all on function sportmap.valid_game_search_criteria(jsonb),
  sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) to sportmap_discovery_reader;
notify pgrst,'reload schema';
