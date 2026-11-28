-- UX V3: additive, no profile/venue rewrites. Catalog import is a separate local/operator step.
create table sportmap.search_regions(
 id text primary key check(id ~ '^vn:(province|commune|familiar):[a-z0-9-]{1,40}$'),
 country_code text not null references sportmap.countries(code),kind text not null check(kind in ('province','commune','familiar')),
 parent_id text references sportmap.search_regions(id),label text not null check(length(label) between 1 and 200),
 aliases jsonb not null default '[]' check(jsonb_typeof(aliases)='array'),catalog_version text not null,
 source_url text not null,geometry extensions.geometry(MultiPolygon,4326) not null check(extensions.st_isvalid(geometry))
);
alter table sportmap.search_regions enable row level security;
revoke all on sportmap.search_regions from public,anon,authenticated,sportmap_discovery_reader;
grant select on sportmap.search_regions to sportmap_discovery_reader;
create policy search_regions_public_catalog on sportmap.search_regions for select to sportmap_discovery_reader using (true);
create index search_regions_geometry on sportmap.search_regions using gist(geometry);
create index search_regions_parent on sportmap.search_regions(parent_id);
alter table sportmap.cities add column search_region_id text references sportmap.search_regions(id);
grant select(search_region_id) on sportmap.cities to sportmap_discovery_reader;
-- Enforce the polygon rule even when an older client calls the retained v4 RPC.
create function sportmap.validate_current_profile_region() returns trigger language plpgsql set search_path='' as $$
declare region_id text;
begin
 select search_region_id into region_id from sportmap.cities where id=new.city_id;
 if region_id is not null and new.play_cell is not null and not exists(select from sportmap.search_regions r where r.id=region_id
  and extensions.st_covers(r.geometry,extensions.st_centroid(sportmap.play_cell_bounds(new.play_cell)))) then
  raise exception using errcode='23514',message='selected_play_cell_outside_region';
 end if;
 return new;
end $$;
revoke all on function sportmap.validate_current_profile_region() from public,anon,authenticated,sportmap_discovery_reader;
create trigger profile_current_region before insert or update of city_id,play_cell on sportmap.player_profiles for each row execute function sportmap.validate_current_profile_region();
create index player_cell_center_v3 on sportmap.player_profiles using gist ((extensions.st_centroid(sportmap.play_cell_bounds(play_cell)))) where visible and play_cell is not null;
create function public.sportmap_find_players_v5(country text,target_sport text,search_area jsonb,
 target_level text default null,target_time text default null,target_style text default null,
 criteria jsonb default null,include_avatar boolean default false,overlap_only boolean default false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid(); tick timestamptz := clock_timestamp();
  minute timestamptz; hour timestamptz; area_hash text;
  area extensions.geometry; pin extensions.geography; mode text; region sportmap.search_regions%rowtype; radius_km integer; own_schedule jsonb; policy sportmap.countries%rowtype;
  limits sportmap.player_search_limits%rowtype; found_players jsonb;
begin
  if actor is null then return jsonb_build_object('status','forbidden'); end if;
  if not sportmap.aa_profile_policy() then return jsonb_build_object('status','forbidden');end if;
  select * into policy from sportmap.countries c where c.code=country and c.player_discovery_enabled;
  if not found or jsonb_typeof(search_area) is distinct from 'object' or length(search_area::text)>1000 then return jsonb_build_object('status','invalid');end if;
  mode:=search_area->>'mode';
  if mode='all' then
    if search_area-array['mode']<>'{}'::jsonb then return jsonb_build_object('status','invalid');end if;
  elsif mode='region' then
    if search_area-array['mode','regionId','catalogVersion']<>'{}'::jsonb then return jsonb_build_object('status','invalid');end if;
    select * into region from sportmap.search_regions r where r.id=search_area->>'regionId' and r.catalog_version=search_area->>'catalogVersion' and r.country_code=country;
    if not found then return jsonb_build_object('status','region_unavailable');end if;
  elsif mode='radius' then
    if search_area-array['mode','center','radiusKm']<>'{}'::jsonb or jsonb_typeof(search_area->'center') is distinct from 'object'
      or (search_area->'center')-array['lng','lat']<>'{}'::jsonb
      or jsonb_typeof(search_area#>'{center,lng}') is distinct from 'number' or jsonb_typeof(search_area#>'{center,lat}') is distinct from 'number'
      or jsonb_typeof(search_area->'radiusKm') is distinct from 'number' then return jsonb_build_object('status','invalid');end if;
    if not (search_area->>'radiusKm')::numeric in (1,3,5,10) or not (search_area#>>'{center,lng}')::numeric between -180 and 180 or not (search_area#>>'{center,lat}')::numeric between -85 and 85
      or round((search_area#>>'{center,lng}')::numeric,2)<>(search_area#>>'{center,lng}')::numeric or round((search_area#>>'{center,lat}')::numeric,2)<>(search_area#>>'{center,lat}')::numeric then return jsonb_build_object('status','invalid');end if;
    radius_km:=(search_area->>'radiusKm')::integer;
    area:=extensions.st_setsrid(extensions.st_makepoint((search_area#>>'{center,lng}')::float8,(search_area#>>'{center,lat}')::float8),4326);
    pin:=area::extensions.geography;
    if not extensions.st_covers(policy.bounds,area) then return jsonb_build_object('status','invalid');end if;
  else return jsonb_build_object('status','invalid');end if;
  if not exists(select from sportmap.sports s where s.id=target_sport and (target_level is null or s.skill_levels ? target_level))
    or (target_time is not null and target_time not in ('flexible','weekday-evening','weekend'))
    or (target_style is not null and target_style not in ('social','practice','beginner-friendly'))
    or (criteria is not null and (not sportmap.valid_game_search_criteria(criteria) or criteria->>'sportId' is distinct from target_sport or target_level is not null))
  then return jsonb_build_object('status','invalid');end if;
  select weekly_availability into own_schedule from sportmap.player_profiles where user_id=actor;
  if overlap_only and own_schedule is null then return jsonb_build_object('status','invalid');end if;
  minute := date_trunc('minute',tick); hour := date_trunc('hour',tick);
  -- Keep only the last one-way normalized area key and counters, never raw pins/history.
  area_hash := md5(actor::text || country || search_area::text);
  insert into sportmap.player_search_limits(user_id,minute_bucket,uses) values(actor,minute,0) on conflict do nothing;
  select * into limits from sportmap.player_search_limits where user_id=actor for update;
  if limits.minute_bucket <> minute then limits.uses:=0; end if;
  if limits.hour_bucket is distinct from hour then limits.hour_uses:=0; limits.area_changes:=0; limits.last_area_hash:=null; end if;
  if limits.uses >= policy.player_scans_per_minute or limits.hour_uses >= policy.player_scans_per_hour
    or (limits.last_area_hash is distinct from area_hash and limits.area_changes >= policy.player_area_changes_per_hour)
  then return jsonb_build_object('status','limited'); end if;
  update sportmap.player_search_limits set minute_bucket=minute,uses=limits.uses+1,hour_bucket=hour,
    hour_uses=limits.hour_uses+1,area_changes=limits.area_changes + case when limits.last_area_hash is distinct from area_hash then 1 else 0 end,
    last_area_hash=area_hash where user_id=actor;
  delete from sportmap.player_discovery_grants where viewer_id=actor or expires_at < tick;


  with candidates as (
    select p.*,c.name_vi,ps.skill_level,ps.sport_domains,ps.preference,count(*) over(partition by p.play_cell,p.disclose_profile) as group_size
    from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
    join sportmap.player_sports ps on ps.user_id=p.user_id and ps.sport_id=target_sport
    where p.visible and p.user_id<>actor and p.play_cell is not null and c.country_code=country
      and (mode='all' or (mode='region' and extensions.st_covers(region.geometry,extensions.st_centroid(sportmap.play_cell_bounds(p.play_cell))))
        or (mode='radius' and extensions.st_dwithin(sportmap.play_cell_bounds(p.play_cell)::extensions.geography,pin,radius_km*1000)))
      and (criteria is null or (p.disclose_profile and (
        (jsonb_array_length(ps.sport_domains)=0 and sportmap.game_search_match_kind(target_sport,null,criteria,ps.skill_level,'{}','{}') is not null)
        or exists(select from jsonb_array_elements(ps.sport_domains) assessment where sportmap.game_search_match_kind(target_sport,assessment,criteria,ps.skill_level,jsonb_build_object('format',assessment->>'formatId'),'{}') is not null))))
      and (not overlap_only or p.disclose_profile and sportmap.availability_overlap(own_schedule,p.weekly_availability)='overlap')
      -- A narrow filter must not disclose any field an anonymous player hid.
      and (p.disclose_profile or (
        target_level is null and target_time is null and target_style is null and criteria is null and not overlap_only
        and not exists(select from sportmap.player_invites i
          where least(i.sender_id,i.recipient_id)=least(actor,p.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,p.user_id))
      ))
      and (target_level is null or ps.skill_level=target_level)
      and (target_time is null or p.play_time in ('flexible',target_time))
      and (target_style is null or p.play_style=target_style)
      and not exists(select from sportmap.player_invites i where i.status='blocked'
        and least(i.sender_id,i.recipient_id)=least(actor,p.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,p.user_id))
  ), limited as (
    select * from candidates where (sportmap.aa_profile_policy() and disclose_profile) or group_size>=policy.player_min_group order by md5(actor::text || id::text),id limit 18
  ), grants as (
    insert into sportmap.player_discovery_grants(viewer_id,target_id,sport_id,filter_level,filter_time,filter_style,expires_at,invite_token)
    select actor,user_id,target_sport,target_level,target_time,target_style,tick+case when sportmap.aa_profile_policy() and disclose_profile then interval '5 minutes' else interval '20 seconds' end,
      case when not disclose_profile then gen_random_uuid() end
    from limited returning target_id,invite_token
  )
  select coalesce(jsonb_agg(case when not p.disclose_profile then jsonb_build_object(
    'id',g.invite_token,'anonymous',true
  ) else jsonb_build_object(
    'id',p.id,'alias',coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6))),
    'publicProfile',sportmap.aa_profile_policy(),'bio',p.bio,'level',p.skill_level,'trust',sportmap.trust_summary(p.user_id),'city',p.name_vi,
    'time',p.play_time,'style',p.play_style,'demo',p.is_demo,'preference',p.preference,'assessments',p.sport_domains,
    'availability',p.weekly_availability,'scheduleMatch',sportmap.availability_overlap(own_schedule,p.weekly_availability),
    'has_avatar',include_avatar and public.sportmap_avatar_finder_current(actor,p.id,target_sport) is not null
  ) end order by md5(actor::text || coalesce(g.invite_token,p.id)::text),p.id),'[]'::jsonb) into found_players
  from limited p join grants g on g.target_id=p.user_id;
  return jsonb_build_object('status','ok','players',found_players,'expiresAt',floor(extract(epoch from tick+interval '20 seconds')*1000));
end $function$;

revoke all on function public.sportmap_find_players_v5(text,text,jsonb,text,text,text,jsonb,boolean,boolean) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_find_players_v5(text,text,jsonb,text,text,text,jsonb,boolean,boolean) to authenticated;
notify pgrst,'reload schema';

grant execute on function sportmap.play_cell_bounds(text) to sportmap_discovery_reader;

-- New province catalog entries keep an envelope only for the existing camera /
-- compatibility contract. Authoritative validation uses the reference polygon.
create function public.sportmap_save_discovery_profile_v5(
 target_city text,discovery_mode text,target_time text,target_style text,sport_ids text[],area_note text,
 nickname text,introduction text,sport_levels jsonb,target_cell text,sport_preferences jsonb,sport_domains jsonb,availability jsonb
)returns text language plpgsql security definer set search_path='' as $$
declare region_id text;
begin
 if auth.uid() is null or not sportmap.aa_profile_policy() then return 'forbidden';end if;
 select search_region_id into region_id from sportmap.cities where id=target_city;
 if region_id is not null and target_cell is not null and not exists(select from sportmap.search_regions r where r.id=region_id
  and extensions.st_covers(r.geometry,extensions.st_centroid(sportmap.play_cell_bounds(target_cell)))) then return 'invalid_area';end if;
 return public.sportmap_save_discovery_profile_v4(target_city,discovery_mode,target_time,target_style,sport_ids,area_note,nickname,introduction,sport_levels,target_cell,sport_preferences,sport_domains,availability);
end $$;
revoke all on function public.sportmap_save_discovery_profile_v5(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_save_discovery_profile_v5(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb,jsonb) to authenticated;
notify pgrst,'reload schema';
