-- Preserve the behavior users already opted into. The web explicitly sends a mode.
alter table sportmap.player_profiles add column disclose_profile boolean not null default true;
alter table sportmap.player_discovery_grants add column invite_token uuid unique;

create function public.sportmap_my_discovery_mode()
returns text language sql stable security definer set search_path = '' as $$
  select case when not visible then 'hidden' when disclose_profile then 'profile' else 'area' end
  from sportmap.player_profiles where user_id = (select auth.uid())
$$;

create function public.sportmap_save_discovery_profile(
  target_city text, discovery_mode text, target_time text, target_style text, sport_ids text[], area_note text,
  nickname text, introduction text, sport_levels jsonb, target_cell text
) returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); saved text;
begin
  if actor is null then return 'forbidden'; end if;
  if discovery_mode is null or discovery_mode not in ('hidden','area','profile') then return 'invalid'; end if;
  saved := public.sportmap_save_area_profile(target_city,discovery_mode <> 'hidden',target_time,target_style,
    sport_ids,area_note,nickname,introduction,sport_levels,target_cell);
  if saved <> 'saved' then return saved; end if;
  -- Going hidden retains the last identity disclosure setting for legacy clients.
  if discovery_mode <> 'hidden' then
    update sportmap.player_profiles set disclose_profile = (discovery_mode = 'profile') where user_id = actor;
  end if;
  return 'saved';
end $$;
revoke all on function public.sportmap_my_discovery_mode(),
  public.sportmap_save_discovery_profile(text,text,text,text,text[],text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.sportmap_my_discovery_mode(),
  public.sportmap_save_discovery_profile(text,text,text,text,text[],text,text,text,jsonb,text) to authenticated;

-- Old grants cannot be redeemed after switching privacy modes.
create function sportmap.revoke_changed_profile_grants()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from sportmap.player_discovery_grants where viewer_id=new.user_id or target_id=new.user_id;
  return new;
end $$;
revoke all on function sportmap.revoke_changed_profile_grants() from public,anon,authenticated;
create trigger revoke_changed_profile_grants after update of visible,disclose_profile on sportmap.player_profiles
  for each row when (old.visible is distinct from new.visible or old.disclose_profile is distinct from new.disclose_profile)
  execute function sportmap.revoke_changed_profile_grants();

create or replace function public.sportmap_find_players_in_area(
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
    select p.*,c.name_vi,ps.skill_level,count(*) over(partition by p.play_cell,p.disclose_profile) as group_size
    from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
    join sportmap.player_sports ps on ps.user_id=p.user_id and ps.sport_id=target_sport
    where p.visible and p.user_id<>actor and p.play_cell is not null and c.country_code=country
      and extensions.st_dwithin(sportmap.play_cell_bounds(p.play_cell)::extensions.geography,pin,radius_km*1000)
      -- A narrow filter must not disclose any field an anonymous player hid.
      and (p.disclose_profile or (
        target_level is null and target_time is null and target_style is null
        and not exists(select from sportmap.player_invites i
          where least(i.sender_id,i.recipient_id)=least(actor,p.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,p.user_id))
      ))
      and (target_level is null or ps.skill_level=target_level)
      and (target_time is null or p.play_time in ('flexible',target_time))
      and (target_style is null or p.play_style=target_style)
      and not exists(select from sportmap.player_invites i where i.status='blocked'
        and least(i.sender_id,i.recipient_id)=least(actor,p.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,p.user_id))
  ), limited as (
    select * from candidates where group_size>=policy.player_min_group order by md5(actor::text || id::text),id limit 18
  ), grants as (
    insert into sportmap.player_discovery_grants(viewer_id,target_id,sport_id,filter_level,filter_time,filter_style,expires_at,invite_token)
    select actor,user_id,target_sport,target_level,target_time,target_style,tick+interval '20 seconds',
      case when not disclose_profile then gen_random_uuid() end
    from limited returning target_id,invite_token
  )
  select coalesce(jsonb_agg(case when not p.disclose_profile then jsonb_build_object(
    'id',g.invite_token,'anonymous',true
  ) else jsonb_build_object(
    'id',p.id,'alias',coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6))),
    'bio',p.bio,'level',p.skill_level,'trust',sportmap.trust_summary(p.user_id),'city',p.name_vi,
    'time',p.play_time,'style',p.play_style,'demo',p.is_demo
  ) end order by md5(actor::text || coalesce(g.invite_token,p.id)::text),p.id),'[]'::jsonb) into found_players
  from limited p join grants g on g.target_id=p.user_id;
  return jsonb_build_object('status','ok','players',found_players,'expiresAt',floor(extract(epoch from tick+interval '20 seconds')*1000));
end $$;

create or replace function public.sportmap_invite_player(target_profile uuid,target_sport text)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); recipient uuid; grant_row sportmap.player_discovery_grants%rowtype; min_group integer;
begin
  if actor is null then return 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-invite:' || actor::text,0));
  select g.target_id into recipient
  from sportmap.player_discovery_grants g
  join sportmap.player_profiles p on p.user_id=g.target_id
  where g.viewer_id=actor and g.sport_id=target_sport and g.expires_at>clock_timestamp()
    and coalesce(g.invite_token,p.id)=target_profile;
  if recipient is null then return 'unavailable'; end if;
  -- Synchronize with hiding/deleting either profile; hiding still cancels pending invites.
  perform 1 from sportmap.player_profiles where user_id in(actor,recipient) order by user_id for share;
  select * into grant_row from sportmap.player_discovery_grants g
    where g.viewer_id=actor and g.target_id=recipient and g.sport_id=target_sport and g.expires_at>clock_timestamp()
    and coalesce(g.invite_token,(select p.id from sportmap.player_profiles p where p.user_id=recipient))=target_profile;
  if not found then return 'unavailable'; end if;
  select co.player_min_group into min_group
  from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
  join sportmap.countries co on co.code=c.country_code and co.player_discovery_enabled
  join sportmap.player_sports ps on ps.user_id=p.user_id and ps.sport_id=target_sport
  where p.user_id=recipient and p.visible and p.play_cell is not null
    and p.disclose_profile = (grant_row.invite_token is null)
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
      where other.play_cell=p.play_cell and other.disclose_profile=p.disclose_profile
        and other.visible and other.user_id<>actor
        and (other.disclose_profile or (
          grant_row.filter_level is null and grant_row.filter_time is null and grant_row.filter_style is null
          and not exists(select from sportmap.player_invites i
            where least(i.sender_id,i.recipient_id)=least(actor,other.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,other.user_id))
        ))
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
  if grant_row.invite_token is not null then
    delete from sportmap.player_discovery_grants where viewer_id=actor and invite_token=target_profile;
    return 'sent';
  end if;
  return case when found then 'sent' else 'existing' end;
end $$;

create or replace function public.sportmap_my_player_invites()
returns table (id uuid, alias text, sport text, incoming boolean, state text)
language sql stable security definer set search_path = ''
as $$
  select i.id,
    case when i.status='accepted' or (p.visible and p.disclose_profile)
      then coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6)))
      else 'Bạn chơi ẩn danh' end,
    s.name_vi, i.recipient_id = a.id,
    case when i.status = 'pending' and i.created_at < now() - interval '7 days' then 'expired' else i.status end
  from (select auth.uid() as id) a
  join sportmap.player_invites i on a.id in (i.sender_id,i.recipient_id)
  join sportmap.player_profiles p on p.user_id = case when a.id = i.sender_id then i.recipient_id else i.sender_id end
  join sportmap.sports s on s.id = i.sport_id
  order by i.created_at desc, i.id limit 30
$$;

create or replace function public.sportmap_report_content(content_kind text, content_id text, report_reason text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  country_code text;
  evidence_text text;
begin
  if actor is null then return 'forbidden'; end if;
  if report_reason is null or report_reason not in ('harassment','spam','fraud','unsafe_location','incorrect_details','other')
    or content_kind is null or content_kind not in ('game','profile','direct_message','game_message')
    or content_id is null or char_length(content_id) not between 1 and 80
  then return 'invalid'; end if;

  if content_kind = 'profile' then
    if content_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return 'invalid'; end if;
    content_id := lower(content_id);
  elsif content_kind in ('direct_message','game_message') and content_id !~ '^[1-9][0-9]{0,17}$' then
    return 'invalid';
  end if;

  if content_kind = 'game' then
    select c.country_code, left(g.description,500) into country_code,evidence_text
    from sportmap.games g join sportmap.venues v on v.id = g.venue_id and v.is_public
    join sportmap.cities c on c.id = v.city_id
    where g.id = content_id and g.status in ('open','closed','cancelled') for share of g;
  elsif content_kind = 'profile' then
    select c.country_code, '' into country_code,evidence_text
    from sportmap.player_profiles p join sportmap.cities c on c.id = p.city_id
    where p.id = content_id::uuid and p.user_id <> actor and ((p.visible and p.disclose_profile) or exists (
      select from sportmap.player_invites i where actor in (i.sender_id,i.recipient_id)
        and p.user_id in (i.sender_id,i.recipient_id) and i.status in ('accepted','blocked')
    )) for share of p;
  elsif content_kind = 'direct_message' then
    select c.country_code,m.body into country_code,evidence_text
    from sportmap.player_messages m
    join sportmap.player_invites i on i.id = m.invite_id
    join sportmap.player_profiles p on p.user_id = m.sender_id
    join sportmap.cities c on c.id = p.city_id
    where m.id = content_id::bigint and m.sender_id <> actor
      and actor in (i.sender_id,i.recipient_id) and i.status in ('accepted','blocked') for share of m;
  elsif content_kind = 'game_message' then
    select c.country_code,m.body into country_code,evidence_text
    from sportmap.game_messages m join sportmap.games g on g.id = m.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    where m.id = content_id::bigint and m.sender_id <> actor and sportmap.can_read_game_chat(g.id,actor) for share of m;
  end if;
  if country_code is null or not exists (
    select from sportmap.countries co where co.code = country_code and co.safety_reports_enabled
  ) then return 'unavailable'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:report:' || actor::text,0));
  if exists (select from sportmap.safety_reports r
    where r.reporter_id = actor and r.target_kind = content_kind and r.target_id = content_id and r.status = 'pending')
  then return 'saved'; end if;
  if (select count(*) from sportmap.safety_reports where reporter_id = actor and created_at > now() - interval '1 day') >= 5
    then return 'limited'; end if;
  insert into sportmap.safety_reports (reporter_id,target_kind,target_id,reason,evidence,country_code)
  values (actor,content_kind,content_id,report_reason,coalesce(evidence_text,''),country_code);
  return 'saved';
end
$$;
