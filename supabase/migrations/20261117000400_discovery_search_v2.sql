-- Additive V2 search contract. AA assessment writes and legacy matchers stay intact.
alter table sportmap.aa_capability add column search_version integer not null default 2;
alter table sportmap.aa_capability add column search_ready boolean not null default false;
create function public.sportmap_search_capability() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',search_version,'ready',ready and profile_policy and search_ready and search_version=2) from sportmap.aa_capability where singleton
$$;
revoke all on function public.sportmap_search_capability() from public;
grant execute on function public.sportmap_search_capability() to anon,authenticated,sportmap_discovery_reader;

create function sportmap.valid_game_search_criteria(criteria jsonb) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare catalog jsonb; disc jsonb; system jsonb; spec jsonb; item record; number numeric; formats jsonb;
begin
 if criteria is null then return true;end if;
 if jsonb_typeof(criteria) is distinct from 'object' or length(criteria::text)>6000
  or criteria-array['version','sportId','disciplineId','formatIds','level','metrics','context','purpose','includeUnclassified']<>'{}'
  or criteria->'version' is distinct from '2'::jsonb or jsonb_typeof(criteria->'sportId') is distinct from 'string' then return false;end if;
 select definition into catalog from sportmap.sport_domain_catalog where sport_id=criteria->>'sportId' and version=1;
 if catalog is null then return false;end if;
 if criteria ? 'disciplineId' then
  if jsonb_typeof(criteria->'disciplineId') is distinct from 'string' then return false;end if;
  select d into disc from jsonb_array_elements(catalog->'disciplines') d where d->'id'=criteria->'disciplineId';if disc is null then return false;end if;
 end if;
 if criteria ? 'formatIds' then
  formats:=criteria->'formatIds';
  if jsonb_typeof(formats) is distinct from 'array' or jsonb_array_length(formats) not between 1 and 8 then return false;end if;
  if (select count(*)<>count(distinct f) from jsonb_array_elements(formats) f) then return false;end if;
  for item in select value from jsonb_array_elements(formats) loop
   if jsonb_typeof(item.value)<>'string' or not exists(select from jsonb_array_elements(catalog->'disciplines') d cross join lateral jsonb_array_elements(d->'formats') f where (disc is null or d->'id'=disc->'id') and f->'id'=item.value) then return false;end if;
  end loop;
 end if;
 if criteria ? 'includeUnclassified' and (jsonb_typeof(criteria->'includeUnclassified') is distinct from 'boolean' or (criteria->>'includeUnclassified')::boolean and not criteria ? 'level') then return false;end if;
 if criteria ? 'level' then
  if jsonb_typeof(criteria->'level') is distinct from 'object' or not (criteria->'level' ?& array['systemId','systemVersion','source','min','max'])
   or (criteria->'level')-array['systemId','systemVersion','source','min','max']<>'{}' then return false;end if;
  select s into system from jsonb_array_elements(catalog->'systems') s where s->'id'=criteria->'level'->'systemId';
  if system is null or system->'version' is distinct from criteria->'level'->'systemVersion' or system->'source' is distinct from criteria->'level'->'source'
   or jsonb_typeof(criteria->'level'->'min')<>'number' or jsonb_typeof(criteria->'level'->'max')<>'number'
   or (criteria->'level'->>'min')::numeric>(criteria->'level'->>'max')::numeric then return false;end if;
  if jsonb_array_length(catalog->'disciplines')>1 and disc is null then return false;end if;
  if system ? 'disciplines' and exists(select from jsonb_array_elements(catalog->'disciplines') d where (disc is null or d->'id'=disc->'id') and not system->'disciplines' @> jsonb_build_array(d->'id')) then return false;end if;
  if system->>'id'='dupr.entered' and coalesce(jsonb_array_length(formats),0)<>1 then return false;end if;
  for number in select (criteria->'level'->>'min')::numeric union all select (criteria->'level'->>'max')::numeric loop
   if system ? 'levels' then
    if not exists(select from jsonb_array_elements(system->'levels') l where (l->>'value')::numeric=number) then return false;end if;
   elsif number<(system->>'min')::numeric or number>(system->>'max')::numeric or abs((number-(system->>'min')::numeric)/(system->>'step')::numeric-round((number-(system->>'min')::numeric)/(system->>'step')::numeric))>0.00001 then return false;end if;
  end loop;
 end if;
 if criteria ? 'metrics' then
  if jsonb_typeof(criteria->'metrics') is distinct from 'object' then return false;end if;
  for item in select * from jsonb_each(criteria->'metrics') loop
   select m into spec from jsonb_array_elements(catalog->'metrics') m where m->>'id'=item.key;
   if spec is null or jsonb_typeof(item.value)<>'number' then return false;end if;number:=item.value::text::numeric;
   if number<(spec->>'min')::numeric or number>(spec->>'max')::numeric or ((spec->>'integer')::boolean or (spec->>'pace')::boolean) and trunc(number)<>number then return false;end if;
   if spec ? 'disciplines' and (disc is null or not spec->'disciplines' @> jsonb_build_array(disc->'id')) then return false;end if;
   if right(item.key,3)='Min' and spec ? 'pair' and criteria->'metrics' ? (spec->>'pair') and number>(criteria->'metrics'->>(spec->>'pair'))::numeric then return false;end if;
   if spec ? 'requires' and exists(select from jsonb_array_elements_text(spec->'requires') r where not criteria->'metrics' ? r) then return false;end if;
  end loop;
 end if;
 if criteria ? 'context' then
  if jsonb_typeof(criteria->'context') is distinct from 'object' then return false;end if;
  for item in select * from jsonb_each(criteria->'context') loop
   select c into spec from jsonb_array_elements(catalog->'contexts') c where c->>'id'=item.key;
   if spec is null or jsonb_typeof(item.value)<>'string' or not exists(select from jsonb_array_elements(spec->'options') o where o->'id'=item.value) then return false;end if;
  end loop;
 end if;
 if criteria ? 'purpose' and (jsonb_typeof(criteria->'purpose') is distinct from 'string' or criteria->>'purpose' not in ('social','practice','competition')) then return false;end if;
 return true;
exception when others then return false;
end $$;

create function sportmap.game_search_match_kind(sport text,candidate jsonb,criteria jsonb,legacy_level text default null,legacy_choices jsonb default '{}',legacy_brief jsonb default '{}') returns text
language plpgsql stable security definer set search_path='' as $$
declare catalog jsonb; format text:=coalesce(candidate->>'formatId',legacy_choices->>'format'); discipline text:=candidate->>'disciplineId'; item record; actual numeric; metric_key text; actual_metrics jsonb; kind text:='matched'; wanted jsonb:=criteria->'level';
begin
 if criteria is null then return 'matched';end if;
 if not sportmap.valid_game_search_criteria(criteria) or criteria->>'sportId' is distinct from sport then return null;end if;
 if candidate is not null and candidate->>'sportId' is distinct from sport then return null;end if;
 select definition into catalog from sportmap.sport_domain_catalog where sport_id=sport and version=1;
 if discipline is null then select d->>'id' into discipline from jsonb_array_elements(catalog->'disciplines') d where exists(select from jsonb_array_elements(d->'formats') f where f->>'id'=format);end if;
 if criteria ? 'disciplineId' and criteria->>'disciplineId' is distinct from discipline then return null;end if;
 if criteria ? 'formatIds' and not criteria->'formatIds' @> to_jsonb(array[format]) then return null;end if;
 if wanted is not null then
  if candidate is not null then
   if candidate->'version' is distinct from '1'::jsonb then return null;end if;
   -- The allowed-format OR is explicit and scoped to the declared discipline.
   if not exists(select from jsonb_array_elements(catalog->'disciplines') d cross join lateral jsonb_array_elements(d->'formats') f where (not criteria ? 'disciplineId' or d->'id'=criteria->'disciplineId') and f->>'id'=format) then return null;end if;
   if candidate->>'requirement'='any' then kind:='open';
   else
    if candidate ? 'systemId' and (candidate->'systemId' is distinct from wanted->'systemId' or candidate->'systemVersion' is distinct from wanted->'systemVersion' or candidate->'source' is distinct from wanted->'source') then return null;end if;
    if candidate->>'requirement'='unknown' then
     if not coalesce((criteria->>'includeUnclassified')::boolean,false) then return null;end if;kind:='unclassified';
    elsif candidate->>'requirement'<>'range' or candidate->'systemId' is distinct from wanted->'systemId' or candidate->>'min' is null or candidate->>'max' is null or (candidate->>'max')::numeric<(wanted->>'min')::numeric or (candidate->>'min')::numeric>(wanted->>'max')::numeric then return null;end if;
   end if;
  elsif legacy_level='all' then kind:='open';
  else if not coalesce((criteria->>'includeUnclassified')::boolean,false) then return null;end if;kind:='unclassified';end if;
 end if;
 actual_metrics:=coalesce(candidate->'metrics','{}');
 if sport in ('running','cycling') then
  for item in select * from (values('distanceKm','distance_km'),('paceMin','pace_min'),('paceMax','pace_max'),('speedMin','speed_min'),('speedMax','speed_max')) mapping(domain_key,brief_key) loop
   if not actual_metrics ? item.domain_key and legacy_brief ? item.brief_key then actual_metrics:=actual_metrics||jsonb_build_object(item.domain_key,legacy_brief->item.brief_key);end if;
  end loop;
 end if;
 for item in select * from jsonb_each(coalesce(criteria->'metrics','{}')) loop
  metric_key:=case when right(item.key,3)='Min' then left(item.key,length(item.key)-3)||'Max' when right(item.key,3)='Max' then left(item.key,length(item.key)-3)||'Min' else item.key end;
  actual:=(actual_metrics->>metric_key)::numeric;if actual is null then return null;end if;
  if right(item.key,3)='Min' then if actual<item.value::text::numeric then return null;end if;
  elsif actual>item.value::text::numeric then return null;end if;
 end loop;
 for item in select * from jsonb_each(coalesce(criteria->'context','{}')) loop
  if coalesce(candidate->'context'->item.key,legacy_choices->item.key) is distinct from item.value then return null;end if;
 end loop;
 if criteria ? 'purpose' and candidate->'purpose' is distinct from criteria->'purpose' then return null;end if;
 return kind;
exception when others then return null;
end $$;
revoke all on function sportmap.valid_game_search_criteria(jsonb),sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.game_search_match_kind(text,jsonb,jsonb,text,jsonb,jsonb) to sportmap_discovery_reader;

-- Reject new conflicting writes without rewriting or invalidating legacy rows.
create function sportmap.check_game_domain_format() returns trigger language plpgsql set search_path='' as $$
begin
 if new.sport_domain is not null and new.game_choices ? 'format' and new.game_choices->>'format' is distinct from new.sport_domain->>'formatId' then raise check_violation using message='game_format_conflict';end if;
 return new;
end $$;
revoke all on function sportmap.check_game_domain_format() from public,anon,authenticated;
create trigger game_domain_format_consistency before insert or update of sport_domain,game_choices on sportmap.games for each row execute function sportmap.check_game_domain_format();

-- Preserve the deployed schedule implementation, revisions and authorization.
alter function public.sportmap_reschedule_game_v2(text,integer,text,timestamp,jsonb) rename to sportmap_reschedule_game_v2_aa;
revoke all on function public.sportmap_reschedule_game_v2_aa(text,integer,text,timestamp,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
create function public.sportmap_reschedule_game_v2(target_game_id text,expected_revision integer,target_venue_id text,local_start timestamp,game_domain jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare game sportmap.games%rowtype;
begin
 if auth.uid() is null or not sportmap.aa_profile_policy() then return 'forbidden';end if;
 select * into game from sportmap.games where id=target_game_id for update;
 if not found or game.host_user_id is distinct from auth.uid() then return 'forbidden';end if;
 if game_domain is not null and game.game_choices ? 'format' and game.game_choices->>'format' is distinct from game_domain->>'formatId' then return 'invalid';end if;
 return public.sportmap_reschedule_game_v2_aa(target_game_id,expected_revision,target_venue_id,local_start,game_domain);
end $$;
revoke all on function public.sportmap_reschedule_game_v2(text,integer,text,timestamp,jsonb) from public,anon,sportmap_discovery_reader;
grant execute on function public.sportmap_reschedule_game_v2(text,integer,text,timestamp,jsonb) to authenticated;
notify pgrst,'reload schema';
