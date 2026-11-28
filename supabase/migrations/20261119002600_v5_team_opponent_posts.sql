alter table sportmap.play_intents add column opponent_team_id uuid references sportmap.sport_groups on delete set null;
alter table sportmap.play_intents drop constraint play_intents_purpose_check, drop constraint football_opponent_terms;
alter table sportmap.play_intents add constraint play_intents_purpose_check
  check (purpose in ('session','regular') or (purpose='opponent' and sport_id in ('football','basketball')));
alter table sportmap.play_intents add constraint opponent_terms check (
  (opponent_format is null and opponent_intensity is null and opponent_team_id is null)
  or (purpose='opponent' and opponent_format is not null and opponent_intensity is not null
    and opponent_intensity in ('friendly','moderate','competitive'))
);
alter index sportmap.football_opponent_area_idx rename to opponent_area_idx;

-- Keep old clients on the football-only public contract, sharing its validation in private.
alter function public.sportmap_create_play_intent_v2(uuid,text,text,text,text,text) set schema sportmap;
create or replace function sportmap.sportmap_create_play_intent_v2(
  request_id uuid,target_sport text,target_city text,intent_text text,preferred text,target_purpose text
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  existing sportmap.play_intents%rowtype;
  clean_text text:=btrim(replace(replace(intent_text,chr(13)||chr(10),chr(10)),chr(13),chr(10)));
begin
  if actor is null then return 'forbidden'; end if;
  if target_purpose is null or target_purpose not in ('session','regular','opponent')
    or target_purpose='opponent' and not coalesce(target_sport in ('football','basketball'),false)
    or request_id is null or intent_text is null or char_length(clean_text) not between 1 and 500
    or not sportmap.valid_game_description(clean_text) or preferred is null
    or preferred not in ('flexible','weekday-evening','weekend')
    or not exists(select from sportmap.sports s where s.id=target_sport)
    or not exists(select from sportmap.cities c join sportmap.countries co on co.code=c.country_code
      where c.id=target_city and co.core_features_enabled)
  then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:intent:'||actor::text,0));
  select * into existing from sportmap.play_intents where id=request_id;
  if found then return case when existing.host_id=actor and existing.sport_id=target_sport
    and existing.city_id=target_city and existing.description=clean_text and existing.preferred_time=preferred
    and existing.purpose=target_purpose then 'saved' else 'unavailable' end; end if;
  if (select count(*) from sportmap.play_intents where host_id=actor and status='open' and expires_at>now())>=10
    then return 'limited'; end if;
  insert into sportmap.play_intents(id,host_id,sport_id,city_id,description,preferred_time,purpose)
  values(request_id,actor,target_sport,target_city,clean_text,preferred,target_purpose) on conflict(id) do nothing;
  return case when found then 'saved' else 'unavailable' end;
end
$$;

create function public.sportmap_create_play_intent_v2(
  request_id uuid,target_sport text,target_city text,intent_text text,preferred text,target_purpose text
) returns text language sql security definer set search_path='' as $$
  select case when target_purpose='opponent' and target_sport is distinct from 'football' then 'invalid'
    else sportmap.sportmap_create_play_intent_v2(request_id,target_sport,target_city,intent_text,preferred,target_purpose) end
$$;

create function public.sportmap_create_team_opponent_intent_v2(
  request_id uuid,target_sport text,target_city text,intent_text text,preferred text,format_id text,intensity text,target_team uuid
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  country text;
  existing sportmap.play_intents%rowtype;
  outcome text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select c.country_code into country from sportmap.cities c where c.id=target_city;
  if request_id is null or sportmap.session_location_capability(country) is distinct from 1
    or not coalesce(target_sport in ('football','basketball'),false)
    or not coalesce(intensity in ('friendly','moderate','competitive'),false)
    or not exists(select from sportmap.sport_domain_catalog c
      cross join lateral jsonb_array_elements(c.definition#>'{disciplines,0,formats}') f
      where c.sport_id=target_sport and c.version=1 and f->>'id'=format_id)
    or (target_team is not null and not exists(
      select from sportmap.sport_groups g join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
      where g.id=target_team and g.owner_id=actor and g.kind='team' and g.sport_id=target_sport))
  then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:intent:'||actor::text,0));
  select * into existing from sportmap.play_intents i where i.id=request_id;
  if found and (existing.host_id<>actor or existing.opponent_format is distinct from format_id
    or existing.opponent_intensity is distinct from intensity or existing.opponent_team_id is distinct from target_team)
  then return 'unavailable'; end if;
  outcome:=sportmap.sportmap_create_play_intent_v2(request_id,target_sport,target_city,intent_text,preferred,'opponent');
  if outcome='saved' and existing.id is null then
    update sportmap.play_intents set opponent_format=format_id,opponent_intensity=intensity,opponent_team_id=target_team
    where id=request_id and host_id=actor;
  end if;
  return outcome;
end
$$;

create or replace function public.sportmap_create_football_opponent_intent(
  request_id uuid,target_city text,intent_text text,preferred text,format_id text,intensity text
) returns text language sql security definer set search_path='' as $$
  select public.sportmap_create_team_opponent_intent_v2(request_id,'football',target_city,intent_text,preferred,format_id,intensity,null)
$$;

create function sportmap.link_new_opponent_team() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.source_intent is not null and new.kind='team' then
    update sportmap.play_intents i set opponent_team_id=new.id
    where i.id=new.source_intent and i.host_id=new.owner_id and i.sport_id=new.sport_id and i.purpose='opponent'
      and i.status='open' and i.expires_at>now() and i.opponent_format is not null and i.opponent_team_id is null;
  end if;
  return null;
end
$$;
create trigger link_new_opponent_team after insert on sportmap.sport_groups
  for each row execute function sportmap.link_new_opponent_team();

create function sportmap.eligible_opponent_team(country text,target_intent uuid)
returns table (team_id uuid,team_name text,sport_id text,format_id text,intensity text)
language sql stable set search_path='' as $$
  select g.id,g.name,i.sport_id,i.opponent_format,i.opponent_intensity
  from sportmap.play_intents i join sportmap.sport_groups g on g.id=i.opponent_team_id
  join sportmap.cities c on c.id=i.city_id and c.country_code=country
  join sportmap.group_catalog(country) d on d.venue_id=g.venue_id and d.sport_id=g.sport_id
  where i.id=target_intent and i.status='open' and i.expires_at>now() and i.purpose='opponent'
    and g.kind='team' and g.owner_id=i.host_id and g.sport_id=i.sport_id and i.host_id<>auth.uid()
    and not sportmap.group_blocked(auth.uid(),i.host_id)
    and not exists(select from sportmap.account_restrictions r where r.user_id=i.host_id)
$$;

create function public.sportmap_opponent_target_v2(country text,target_intent uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',g.team_name,'sport',g.sport_id,'formatId',g.format_id,'intensity',g.intensity)
  from sportmap.eligible_opponent_team(country,target_intent) g
  where public.sportmap_account_access() and sportmap.session_location_capability(country)=1
$$;

create function public.sportmap_my_opponent_teams_v2(country text)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'sport',g.sport_id) order by g.name,g.id),'[]'::jsonb)
  from sportmap.sport_groups g join sportmap.group_catalog(country) d on d.venue_id=g.venue_id and d.sport_id=g.sport_id
  where public.sportmap_account_access() and sportmap.session_location_capability(country)=1 and g.owner_id=auth.uid()
    and g.kind='team' and g.sport_id in ('football','basketball')
$$;

create function public.sportmap_propose_team_match_from_post(
  country text,target_sport text,request_id uuid,from_team uuid,target_intent uuid,local_start timestamp,terms jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  previous sportmap.session_write_receipts%rowtype;
  post_fingerprint bytea:=sha256(convert_to(jsonb_build_array('team-proposal-from-post',target_sport,country,from_team,target_intent,local_start,terms)::text,'UTF8'));
  code uuid;
  outcome text;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1
    or request_id is null or target_intent is null or not exists(
      select from sportmap.sport_groups g where g.id=from_team and g.sport_id=target_sport and g.kind='team' and g.owner_id=actor)
  then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into previous from sportmap.session_write_receipts r where r.actor_id=actor and r.request_id=sportmap_propose_team_match_from_post.request_id;
  if found then return case when previous.fingerprint=post_fingerprint then 'saved' else 'invalid' end; end if;
  perform from sportmap.play_intents i where i.id=target_intent for share;
  select g.team_code into code from sportmap.eligible_opponent_team(country,target_intent) e
    join sportmap.sport_groups g on g.id=e.team_id where g.sport_id=target_sport;
  if not found then return 'unavailable'; end if;
  outcome:=public.sportmap_propose_team_match_v2(country,target_sport,request_id,from_team,code,local_start,terms);
  -- A retry identifies the same public post even after the private team code rotates.
  if outcome='saved' then
    update sportmap.session_write_receipts r set fingerprint=post_fingerprint
    where r.actor_id=actor and r.request_id=sportmap_propose_team_match_from_post.request_id;
  end if;
  return outcome;
end
$$;

create or replace function public.sportmap_play_intents_page_v3(
  country text,filter_city text,filter_sport text,mine_only boolean,before_intent uuid,filter_purpose text,filter_format text,filter_intensity text
) returns jsonb language sql stable security definer set search_path='' as $$
  with eligible as not materialized (
    select i.*,c.name_vi city,c.time_zone
    from sportmap.play_intents i
    join sportmap.cities c on c.id=i.city_id and c.country_code=country
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
    where public.sportmap_account_access()
      and sportmap.session_location_capability(country)=1 and not sportmap.group_blocked(auth.uid(),i.host_id)
      and (filter_format is null or i.opponent_format=filter_format)
      and (filter_intensity is null or i.opponent_intensity=filter_intensity)
      and (filter_city is null or i.city_id=filter_city)
      and (filter_sport is null or i.sport_id=filter_sport)
      and (filter_purpose='all' or i.purpose=filter_purpose or (filter_purpose is null and i.purpose<>'opponent'))
      and ((mine_only and i.host_id=(select auth.uid())) or (not mine_only and (
        (i.status='open' and i.expires_at>now())
        or (i.status='converted' and (i.host_id=(select auth.uid()) or exists(
          select from sportmap.intent_interests x where x.intent_id=i.id and x.user_id=(select auth.uid())
        ))))))
  ), selected as (
    select i.* from eligible i
    where before_intent is null
      or (i.created_at,i.id)<(select a.created_at,a.id from eligible a where a.id=before_intent)
    order by i.created_at desc,i.id desc limit 21
  ), cards as (
    select i.id,s.name_vi sport,i.sport_id,i.city,i.time_zone,i.description,i.preferred_time,i.purpose,i.opponent_format,i.opponent_intensity,
      i.purpose='opponent' and i.opponent_team_id is null as opponent_unlinked,
      i.opponent_team_id is not null and exists(select from sportmap.eligible_opponent_team(country,i.id)) as opponent_ready,
      case when i.status='open' and i.expires_at<=now() then 'expired' else i.status end as status,
      i.created_at,i.expires_at,i.host_id=(select auth.uid()) as mine,
      i.status='open' and not i.extended and i.expires_at>now() and i.expires_at<=now()+interval '2 days'
        and i.host_id=(select auth.uid()) as can_extend,
      (select count(*)::integer from sportmap.intent_interests x where x.intent_id=i.id) as interest_count,
      exists(select from sportmap.intent_interests x where x.intent_id=i.id and x.user_id=(select auth.uid())) as interested,
      case when v.is_public and g.status in ('open','closed','cancelled') then g.id end as game_id
    from selected i join sportmap.sports s on s.id=i.sport_id
    left join sportmap.games g on g.id=i.game_id left join sportmap.venues v on v.id=g.venue_id
    order by i.created_at desc,i.id desc limit 20
  )
  select jsonb_build_object('intents',coalesce(jsonb_agg(to_jsonb(cards) order by created_at desc,id desc),'[]'::jsonb),
    'older',case when (select count(*) from selected)>20 then (array_agg(id order by created_at,id))[1] end)
  from cards
$$;

revoke all on function sportmap.sportmap_create_play_intent_v2(uuid,text,text,text,text,text),
  sportmap.link_new_opponent_team(),sportmap.eligible_opponent_team(text,uuid),
  public.sportmap_create_play_intent_v2(uuid,text,text,text,text,text),
  public.sportmap_create_team_opponent_intent_v2(uuid,text,text,text,text,text,text,uuid),
  public.sportmap_opponent_target_v2(text,uuid),public.sportmap_my_opponent_teams_v2(text),
  public.sportmap_propose_team_match_from_post(text,text,uuid,uuid,uuid,timestamp,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_create_play_intent_v2(uuid,text,text,text,text,text),
  public.sportmap_create_team_opponent_intent_v2(uuid,text,text,text,text,text,text,uuid),
  public.sportmap_opponent_target_v2(text,uuid),public.sportmap_my_opponent_teams_v2(text),
  public.sportmap_propose_team_match_from_post(text,text,uuid,uuid,uuid,timestamp,jsonb) to authenticated;
notify pgrst,'reload schema';
