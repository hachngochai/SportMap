-- Default profile avatars (media_slot = 0) to share_in_finder = true when activated,
-- preserve sharing preference across temporary profile hide/show toggles (viewer RPCs
-- still enforce visible, disclose_profile, play_cell and block checks), and return
-- safe cache-busting avatar tags across Finder, Public Profile, and Home Suggestions.

drop trigger if exists revoke_avatar_sharing on sportmap.player_profiles;

create or replace function public.sportmap_avatar_activate(actor uuid, object_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return false; end if;
  select * into upload from sportmap.avatar_uploads where owner_id = actor and object_id = object_key
    and media_slot between 0 and 3 for update;
  if not found then return false; end if;
  if upload.state = 'active' then return true; end if;
  if upload.state <> 'pending' or upload.created_at <= now() - interval '2 minutes' then return false; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where owner_id = actor and media_slot = upload.media_slot and state = 'active';
  update sportmap.avatar_uploads
    set state = 'active',
        share_in_finder = (upload.media_slot = 0)
    where object_id = object_key;
  return true;
end $$;

-- Sync existing active slot-0 avatars for already-public profiles so other players see them immediately.
update sportmap.avatar_uploads a
set share_in_finder = true
where a.media_slot = 0
  and a.state = 'active'
  and not a.share_in_finder
  and exists (
    select 1 from sportmap.player_profiles p
    where p.user_id = a.owner_id
      and p.visible
      and p.disclose_profile
      and not p.is_demo
      and p.play_cell is not null
  );

create or replace function public.sportmap_public_player_profile(target_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'id',p.id,
  'name',coalesce(nullif(p.display_name,''),'SportMap'),
  'bio',p.bio,
  'availability',p.weekly_availability,
  'city',c.name_vi,
  'time',p.play_time,
  'style',p.play_style,
  'trust',sportmap.trust_summary(p.user_id),
  'has_avatar',not p.is_demo and av.object_id is not null,
  'avatar_tag',case when not p.is_demo and av.object_id is not null then left(md5(av.object_id::text), 10) end,
  'sports',coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',ps.sport_id,'level',ps.skill_level,'preference',ps.preference,'assessments',ps.sport_domains
    ) order by ps.sport_id)
    from sportmap.player_sports ps where ps.user_id=p.user_id
  ),'[]'::jsonb)
 )
 from sportmap.player_profiles p
 join sportmap.cities c on c.id=p.city_id
 left join lateral (
   select a.object_id
   from sportmap.avatar_uploads a
   where a.owner_id=p.user_id and a.media_slot=0 and a.state='active' and a.share_in_finder
   limit 1
 ) av on true
 where p.user_id=sportmap.aa_public_recipient(auth.uid(),target_profile)
$$;

create or replace function public.sportmap_find_players_v5(
  country text, target_sport text, search_area jsonb,
  target_level text default null, target_time text default null, target_style text default null,
  criteria jsonb default null, include_avatar boolean default false, overlap_only boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  actor uuid := auth.uid(); tick timestamptz := clock_timestamp();
  minute timestamptz; hour timestamptz; area_hash text;
  area extensions.geometry; pin extensions.geography; mode text; region sportmap.search_regions%rowtype; radius_km integer; own_schedule jsonb; policy sportmap.countries%rowtype;
  limits sportmap.player_search_limits%rowtype; found_players jsonb;
begin
  if actor is null then return jsonb_build_object('status','forbidden'); end if;
  if not sportmap.aa_profile_policy() then return jsonb_build_object('status','forbidden'); end if;
  select * into policy from sportmap.countries c where c.code=country and c.player_discovery_enabled;
  if not found or jsonb_typeof(search_area) is distinct from 'object' or length(search_area::text)>1000 then return jsonb_build_object('status','invalid'); end if;
  mode:=search_area->>'mode';
  if mode='all' then
    if search_area-array['mode']<>'{}'::jsonb then return jsonb_build_object('status','invalid'); end if;
  elsif mode='region' then
    if search_area-array['mode','regionId','catalogVersion']<>'{}'::jsonb then return jsonb_build_object('status','invalid'); end if;
    select * into region from sportmap.search_regions r where r.id=search_area->>'regionId' and r.catalog_version=search_area->>'catalogVersion' and r.country_code=country;
    if not found then return jsonb_build_object('status','region_unavailable'); end if;
  elsif mode='radius' then
    if search_area-array['mode','center','radiusKm']<>'{}'::jsonb or jsonb_typeof(search_area->'center') is distinct from 'object'
      or (search_area->'center')-array['lng','lat']<>'{}'::jsonb
      or jsonb_typeof(search_area#>'{center,lng}') is distinct from 'number' or jsonb_typeof(search_area#>'{center,lat}') is distinct from 'number'
      or jsonb_typeof(search_area->'radiusKm') is distinct from 'number' then return jsonb_build_object('status','invalid'); end if;
    if not (search_area->>'radiusKm')::numeric in (1,3,5,10) or not (search_area#>>'{center,lng}')::numeric between -180 and 180 or not (search_area#>>'{center,lat}')::numeric between -85 and 85
      or round((search_area#>>'{center,lng}')::numeric,2)<>(search_area#>>'{center,lng}')::numeric or round((search_area#>>'{center,lat}')::numeric,2)<>(search_area#>>'{center,lat}')::numeric then return jsonb_build_object('status','invalid'); end if;
    radius_km:=(search_area->>'radiusKm')::integer;
    area:=extensions.st_setsrid(extensions.st_makepoint((search_area#>>'{center,lng}')::float8,(search_area#>>'{center,lat}')::float8),4326);
    pin:=area::extensions.geography;
    if not extensions.st_covers(policy.bounds,area) then return jsonb_build_object('status','invalid'); end if;
  else return jsonb_build_object('status','invalid'); end if;
  if not exists(select from sportmap.sports s where s.id=target_sport and (target_level is null or s.skill_levels ? target_level))
    or (target_time is not null and target_time not in ('flexible','weekday-evening','weekend'))
    or (target_style is not null and target_style not in ('social','practice','beginner-friendly'))
    or (criteria is not null and (not sportmap.valid_game_search_criteria(criteria) or criteria->>'sportId' is distinct from target_sport or target_level is not null))
  then return jsonb_build_object('status','invalid'); end if;
  select weekly_availability into own_schedule from sportmap.player_profiles where user_id=actor;
  if overlap_only and own_schedule is null then return jsonb_build_object('status','invalid'); end if;
  minute := date_trunc('minute',tick); hour := date_trunc('hour',tick);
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
  ), enriched as (
    select p.*, g.invite_token,
      case when include_avatar and p.disclose_profile then public.sportmap_avatar_finder_current(actor,p.id,target_sport) end as avatar_object
    from limited p join grants g on g.target_id=p.user_id
  )
  select coalesce(jsonb_agg(case when not p.disclose_profile then jsonb_build_object(
    'id',p.invite_token,'anonymous',true
  ) else jsonb_build_object(
    'id',p.id,'alias',coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6))),
    'publicProfile',sportmap.aa_profile_policy(),'bio',p.bio,'level',p.skill_level,'trust',sportmap.trust_summary(p.user_id),'city',p.name_vi,
    'time',p.play_time,'style',p.play_style,'demo',p.is_demo,'preference',p.preference,'assessments',p.sport_domains,
    'availability',p.weekly_availability,'scheduleMatch',sportmap.availability_overlap(own_schedule,p.weekly_availability),
    'has_avatar',p.avatar_object is not null,
    'avatar_tag',case when p.avatar_object is not null then left(md5(p.avatar_object::text), 10) end
  ) end order by md5(actor::text || coalesce(p.invite_token,p.id)::text),p.id),'[]'::jsonb) into found_players
  from enriched p;
  return jsonb_build_object('status','ok','players',found_players,'expiresAt',floor(extract(epoch from tick+interval '20 seconds')*1000));
end $function$;

create or replace function public.sportmap_v6_player_suggestions() returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (
    select p.user_id,p.city_id from sportmap.player_profiles p
    where p.user_id=auth.uid() and public.sportmap_v6_recommendation_context()->>'eligible'='true'
  ), matching_sports as (
    select p.id,p.user_id,p.display_name,ps.sport_id,s.sort_order,
      exists(
        select from jsonb_array_elements(selection.sport_domains) a
        cross join jsonb_array_elements(ps.sport_domains) b
        where a->>'requirement'='range' and b->>'requirement'='range'
          and (a->>'disciplineId',a->>'formatId',a->>'systemId',a->>'systemVersion',a->>'source')
            =(b->>'disciplineId',b->>'formatId',b->>'systemId',b->>'systemVersion',b->>'source')
          and (a->>'min')::numeric<=(b->>'max')::numeric and (a->>'max')::numeric>=(b->>'min')::numeric
      ) as matches_level
    from viewer mine join sportmap.player_sports selection on selection.user_id=mine.user_id
    join sportmap.player_sports ps on ps.sport_id=selection.sport_id
    join sportmap.player_profiles p on p.user_id=ps.user_id and p.city_id=mine.city_id
    join sportmap.sports s on s.id=ps.sport_id
    where p.visible and p.disclose_profile and p.play_cell is not null and btrim(p.display_name)<>'' and not p.is_demo
      and sportmap.aa_public_recipient(mine.user_id,p.id,ps.sport_id) is not null
      and not exists(select from sportmap.account_restrictions r where r.user_id=p.user_id)
  ), one_sport as (
    select distinct on (id) id,user_id,display_name,sport_id,matches_level from matching_sports
    order by id,matches_level desc,sort_order,sport_id
  ), picked as (
    select o.*,
      (select a.object_id from sportmap.avatar_uploads a
       where a.owner_id=o.user_id and a.media_slot=0 and a.state='active' and a.share_in_finder
       limit 1) as avatar_object
    from one_sport o order by o.matches_level desc,o.id limit 3
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',id,
    'name',display_name,
    'sportId',sport_id,
    'reason',case when matches_level then 'level' else 'sport' end,
    'hasAvatar',avatar_object is not null,
    'avatarTag',case when avatar_object is not null then left(md5(avatar_object::text), 10) end
  ) order by matches_level desc,id),'[]')
  from picked
$$;

notify pgrst, 'reload schema';
