-- A chosen play area is a stable ~2 km cell, never a device/home coordinate.
-- v1 is anchored at (-180,-85), 50 cells/degree. Keep its resolution immutable.
alter table sportmap.player_profiles add column play_cell text;

create function sportmap.play_cell_bounds(cell text)
returns extensions.geometry language plpgsql immutable set search_path = '' as $$
declare x integer; y integer;
begin
  if cell is null or cell !~ '^v1:(0|[1-9][0-9]{0,4}):(0|[1-9][0-9]{0,3})$' then return null; end if;
  x := split_part(cell,':',2)::integer; y := split_part(cell,':',3)::integer;
  if x >= 18000 or y >= 8500 then return null; end if;
  return extensions.st_makeenvelope(x/50.0-180,y/50.0-85,(x+1)/50.0-180,(y+1)/50.0-85,4326);
end $$;
revoke all on function sportmap.play_cell_bounds(text) from public,anon,authenticated;
alter table sportmap.player_profiles add constraint player_play_cell_valid check (play_cell is null or sportmap.play_cell_bounds(play_cell) is not null);
create index player_profiles_area_geo_idx on sportmap.player_profiles using gist ((sportmap.play_cell_bounds(play_cell)::extensions.geography)) where visible and play_cell is not null;
create index player_profiles_visible_cell_idx on sportmap.player_profiles(play_cell) where visible and play_cell is not null;
-- Do not infer/backfill a small area from a city or private address. Existing profiles
-- require an explicit area choice before discovery; accepted connections keep working.

alter table sportmap.countries
  add column player_min_group integer not null default 3 check (player_min_group >= 3),
  add column player_scans_per_minute integer not null default 12 check (player_scans_per_minute between 1 and 30),
  add column player_scans_per_hour integer not null default 60 check (player_scans_per_hour between 1 and 120),
  add column player_area_changes_per_hour integer not null default 8 check (player_area_changes_per_hour between 1 and 20);
alter table sportmap.player_search_limits
  add column hour_bucket timestamptz,
  add column hour_uses integer not null default 0,
  add column area_changes integer not null default 0,
  add column last_area_hash text;

-- Short-lived permission to invite only a profile actually returned by discovery.
-- No search point, profile area or search history is recorded here.
create table sportmap.player_discovery_grants (
  viewer_id uuid not null references auth.users on delete cascade,
  target_id uuid not null references sportmap.player_profiles(user_id) on delete cascade,
  sport_id text not null references sportmap.sports,
  filter_level text,
  filter_time text,
  filter_style text,
  expires_at timestamptz not null,
  primary key(viewer_id,target_id,sport_id)
);
alter table sportmap.player_discovery_grants enable row level security;
create index player_discovery_grants_expiry_idx on sportmap.player_discovery_grants(expires_at);

create function public.sportmap_my_play_area()
returns text language sql stable security definer set search_path = '' as $$
  select p.play_cell from sportmap.player_profiles p where p.user_id = (select auth.uid())
$$;
revoke all on function public.sportmap_my_play_area() from public,anon,authenticated;
grant execute on function public.sportmap_my_play_area() to authenticated;

-- Preserve the legacy save signature. A legacy city change must not retain the old cell.
create function sportmap.clear_changed_player_area() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.city_id is distinct from new.city_id then new.play_cell := null; end if;
  return new;
end $$;
revoke all on function sportmap.clear_changed_player_area() from public,anon,authenticated;
create trigger clear_changed_player_area before update of city_id on sportmap.player_profiles
  for each row execute function sportmap.clear_changed_player_area();

create function public.sportmap_save_area_profile(
  target_city text,make_visible boolean,target_time text,target_style text,sport_ids text[],area_note text,
  nickname text,introduction text,sport_levels jsonb,target_cell text
) returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); saved text; area extensions.geometry;
begin
  if actor is null then return 'forbidden'; end if;
  area := sportmap.play_cell_bounds(target_cell);
  if (target_cell is not null and area is null) or (make_visible and area is null)
    or (area is not null and not exists (
      select from sportmap.cities c join sportmap.countries co on co.code=c.country_code
      where c.id=target_city and co.player_discovery_enabled and extensions.st_intersects(c.bounds,area)
    )) then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:profile:' || actor::text,0));
  if exists (select from sportmap.cities c join sportmap.countries co on co.code=c.country_code where c.id=target_city and co.core_features_enabled) then
    saved := public.sportmap_update_player_profile(target_city,make_visible,target_time,target_style,sport_ids,area_note,nickname,introduction,sport_levels);
  else
    saved := public.sportmap_save_player_profile(target_city,make_visible,target_time,target_style,sport_ids,area_note);
  end if;
  if saved <> 'saved' then return saved; end if;
  update sportmap.player_profiles set play_cell=target_cell where user_id=actor;
  delete from sportmap.player_discovery_grants where target_id=actor or viewer_id=actor;
  return 'saved';
end $$;
revoke all on function public.sportmap_save_area_profile(text,boolean,text,text,text[],text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.sportmap_save_area_profile(text,boolean,text,text,text[],text,text,text,jsonb,text) to authenticated;

create function public.sportmap_find_players_in_area(
  country text,target_sport text,search_cell text,radius_km integer,
  target_level text default null,target_time text default null,target_style text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid(); tick timestamptz := clock_timestamp();
  minute timestamptz; hour timestamptz; area_hash text;
  area extensions.geometry; pin extensions.geography; policy sportmap.countries%rowtype;
  limits sportmap.player_search_limits%rowtype; found_players jsonb;
begin
  if actor is null then return jsonb_build_object('status','forbidden'); end if;
  area := sportmap.play_cell_bounds(search_cell);
  select * into policy from sportmap.countries c where c.code=country and c.player_discovery_enabled;
  if not found or area is null or not coalesce(radius_km in (1,3,5,10),false)
    or not extensions.st_intersects(policy.bounds,area)
    or not exists(select from sportmap.sports s where s.id=target_sport and (target_level is null or s.skill_levels ? target_level))
    or (target_time is not null and target_time not in ('flexible','weekday-evening','weekend'))
    or (target_style is not null and target_style not in ('social','practice','beginner-friendly'))
  then return jsonb_build_object('status','invalid'); end if;
  minute := date_trunc('minute',tick); hour := date_trunc('hour',tick);
  -- Keep only the last one-way normalized area key and counters, never raw pins/history.
  area_hash := md5(actor::text || country || search_cell);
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
  pin := extensions.st_centroid(area)::extensions.geography;

  with candidates as (
    select p.*,c.name_vi,ps.skill_level,count(*) over(partition by p.play_cell) as group_size
    from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
    join sportmap.player_sports ps on ps.user_id=p.user_id and ps.sport_id=target_sport
    where p.visible and p.user_id<>actor and p.play_cell is not null and c.country_code=country
      and extensions.st_dwithin(sportmap.play_cell_bounds(p.play_cell)::extensions.geography,pin,radius_km*1000)
      and (target_level is null or ps.skill_level=target_level)
      and (target_time is null or p.play_time in ('flexible',target_time))
      and (target_style is null or p.play_style=target_style)
      and not exists(select from sportmap.player_invites i where i.status='blocked'
        and least(i.sender_id,i.recipient_id)=least(actor,p.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,p.user_id))
  ), limited as (
    select * from candidates where group_size>=policy.player_min_group order by md5(actor::text || id::text),id limit 18
  ), grants as (
    insert into sportmap.player_discovery_grants(viewer_id,target_id,sport_id,filter_level,filter_time,filter_style,expires_at)
    select actor,user_id,target_sport,target_level,target_time,target_style,tick+interval '20 seconds' from limited returning target_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'alias',coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6))),
    'bio',p.bio,'level',p.skill_level,'trust',sportmap.trust_summary(p.user_id),'city',p.name_vi,
    'time',p.play_time,'style',p.play_style,'demo',p.is_demo
  ) order by md5(actor::text || p.id::text),p.id),'[]'::jsonb) into found_players
  from limited p join grants g on g.target_id=p.user_id;
  return jsonb_build_object('status','ok','players',found_players,'expiresAt',floor(extract(epoch from tick+interval '20 seconds')*1000));
end $$;
revoke all on function public.sportmap_find_players_in_area(text,text,text,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.sportmap_find_players_in_area(text,text,text,integer,text,text,text) to authenticated;

-- Old clients also search coarse cells; no route can retain city-polygon matching.
create or replace function public.sportmap_find_players(country text,target_sport text,pin_lng double precision,pin_lat double precision,radius_km integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(pin_lng >= -180 and pin_lng < 180 and pin_lat >= -85 and pin_lat < 85,false) then return jsonb_build_object('status','invalid'); end if;
  return public.sportmap_find_players_in_area(country,target_sport,
    'v1:' || floor((pin_lng+180)*50)::integer || ':' || floor((pin_lat+85)*50)::integer,radius_km);
end $$;

create or replace function public.sportmap_invite_player(target_profile uuid,target_sport text)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); recipient uuid; grant_row sportmap.player_discovery_grants%rowtype; min_group integer;
begin
  if actor is null then return 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-invite:' || actor::text,0));
  select user_id into recipient from sportmap.player_profiles where id=target_profile and user_id<>actor;
  if recipient is null then return 'unavailable'; end if;
  -- Synchronize with hiding/deleting either profile; hiding still cancels pending invites.
  perform 1 from sportmap.player_profiles where user_id in(actor,recipient) order by user_id for share;
  select * into grant_row from sportmap.player_discovery_grants g
    where g.viewer_id=actor and g.target_id=recipient and g.sport_id=target_sport and g.expires_at>clock_timestamp();
  if not found then return 'unavailable'; end if;
  select co.player_min_group into min_group
  from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
  join sportmap.countries co on co.code=c.country_code and co.player_discovery_enabled
  join sportmap.player_sports ps on ps.user_id=p.user_id and ps.sport_id=target_sport
  where p.user_id=recipient and p.visible and p.play_cell is not null
    and (grant_row.filter_level is null or ps.skill_level=grant_row.filter_level)
    and (grant_row.filter_time is null or p.play_time in ('flexible',grant_row.filter_time))
    and (grant_row.filter_style is null or p.play_style=grant_row.filter_style)
    and exists(select from sportmap.player_profiles a join sportmap.player_sports s on s.user_id=a.user_id and s.sport_id=target_sport
      join sportmap.cities ac on ac.id=a.city_id and ac.country_code=c.country_code
      where a.user_id=actor and a.visible and a.play_cell is not null)
    and not exists(select from sportmap.player_invites i where i.status='blocked'
      and least(i.sender_id,i.recipient_id)=least(actor,recipient) and greatest(i.sender_id,i.recipient_id)=greatest(actor,recipient))
    and (select count(*) from sportmap.player_profiles other join sportmap.player_sports os on os.user_id=other.user_id and os.sport_id=target_sport
      join sportmap.cities oc on oc.id=other.city_id and oc.country_code=c.country_code
      where other.play_cell=p.play_cell and other.visible and other.user_id<>actor
        and (grant_row.filter_level is null or os.skill_level=grant_row.filter_level)
        and (grant_row.filter_time is null or other.play_time in ('flexible',grant_row.filter_time))
        and (grant_row.filter_style is null or other.play_style=grant_row.filter_style)
        and not exists(select from sportmap.player_invites i where i.status='blocked'
          and least(i.sender_id,i.recipient_id)=least(actor,other.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,other.user_id))
    )>=co.player_min_group;
  if min_group is null then return 'unavailable'; end if;
  if (select count(*) from sportmap.player_invites where sender_id=actor and created_at>=now()-interval '1 day')>=8 then return 'limited'; end if;
  insert into sportmap.player_invites as existing(sender_id,recipient_id,sport_id) values(actor,recipient,target_sport)
  on conflict(least(sender_id,recipient_id),greatest(sender_id,recipient_id)) do update
    set id=excluded.id,sender_id=excluded.sender_id,recipient_id=excluded.recipient_id,sport_id=excluded.sport_id,status='pending',created_at=excluded.created_at
    where existing.status in('pending','declined','withdrawn') and existing.created_at<now()-interval '7 days';
  return case when found then 'sent' else 'existing' end;
end $$;

create or replace function public.sportmap_process_due_jobs()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare inserted integer;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('sportmap:due-jobs',0)) then return 0; end if;
  insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
  select member.id,'reminder','/games/' || g.id,
    'reminder:' || g.id || ':' || g.schedule_revision::text
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
  cross join lateral (
    select g.host_user_id as id where g.host_user_id is not null
    union select p.player_id from sportmap.participations p where p.game_id = g.id and p.status = 'confirmed'
  ) member
  left join sportmap.notification_preferences pref on pref.user_id = member.id
  where g.status = 'open' and g.starts_at > now() and g.starts_at <= now() + interval '1 hour'
    and coalesce(pref.reminders,true)
  on conflict do nothing;
  get diagnostics inserted = row_count;
  -- Bound storage for old private notifications and content snapshots.
  delete from sportmap.user_notifications where created_at < now() - interval '90 days';
  update sportmap.safety_reports set evidence = '' where evidence <> '' and created_at < now() - interval '30 days';
  -- Permissions are also checked by timestamp; physical cleanup bounds storage.
  delete from sportmap.player_discovery_grants where expires_at < clock_timestamp();
  delete from sportmap.player_search_limits where minute_bucket < clock_timestamp() - interval '1 hour';
  return inserted;
end
$$;
revoke all on function public.sportmap_process_due_jobs() from public,anon,authenticated;
grant execute on function public.sportmap_process_due_jobs() to sportmap_jobs;
