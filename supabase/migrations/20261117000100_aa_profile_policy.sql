-- AA rollout is inactive until all three migrations and the matching application are ready.
create table sportmap.aa_capability(singleton boolean primary key default true check(singleton),version integer not null default 1,ready boolean not null default false,profile_policy boolean not null default false);
insert into sportmap.aa_capability(singleton) values(true);
alter table sportmap.aa_capability enable row level security;
revoke all on sportmap.aa_capability from public,anon,authenticated,sportmap_discovery_reader;
create table sportmap.aa_function_backups(identity text primary key,definition text not null);
alter table sportmap.aa_function_backups enable row level security;
revoke all on sportmap.aa_function_backups from public,anon,authenticated,sportmap_discovery_reader;
do $$ begin
 insert into sportmap.aa_function_backups select p.oid::regprocedure::text,pg_get_functiondef(p.oid)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
 and p.proname in ('sportmap_find_players_in_area','sportmap_invite_player','sportmap_start_direct_chat','sportmap_avatar_finder_current')
 on conflict do nothing;
end $$;
create function sportmap.aa_profile_policy() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select ready and profile_policy and version=1 from sportmap.aa_capability where singleton),false)
$$;
revoke all on function sportmap.aa_profile_policy() from public,anon,authenticated,sportmap_discovery_reader;
create function public.sportmap_aa_capability() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',version,'ready',ready and profile_policy) from sportmap.aa_capability where singleton
$$;
revoke all on function public.sportmap_aa_capability() from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_aa_capability() to authenticated;

-- Central current authorization, shared by public projection, contact and consented avatar.
create function sportmap.aa_public_recipient(actor uuid,target_profile uuid,target_sport text default null)
returns uuid language sql stable security definer set search_path='' as $$
 select p.user_id from sportmap.player_profiles p
 join sportmap.cities c on c.id=p.city_id join sportmap.countries co on co.code=c.country_code and co.player_discovery_enabled
 where sportmap.aa_profile_policy() and actor is not null and p.id=target_profile and p.user_id<>actor
 and p.visible and p.disclose_profile and p.play_cell is not null
 and exists(select from auth.users where id=actor)
 and (target_sport is null or exists(select from sportmap.player_sports ps where ps.user_id=p.user_id and ps.sport_id=target_sport))
 and not exists(select from sportmap.player_invites i where i.status='blocked'
 and least(i.sender_id,i.recipient_id)=least(actor,p.user_id) and greatest(i.sender_id,i.recipient_id)=greatest(actor,p.user_id))
$$;
revoke all on function sportmap.aa_public_recipient(uuid,uuid,text) from public,anon,authenticated,sportmap_discovery_reader;
create function public.sportmap_public_player_profile(target_profile uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',coalesce(nullif(p.display_name,''),'SportMap'), 'bio',p.bio,
 'city',c.name_vi,'time',p.play_time,'style',p.play_style,'trust',sportmap.trust_summary(p.user_id),
 'has_avatar',not p.is_demo and exists(select from sportmap.avatar_uploads a where a.owner_id=p.user_id and a.media_slot=0 and a.state='active' and a.share_in_finder),
 'sports',coalesce((select jsonb_agg(jsonb_build_object('id',ps.sport_id,'level',ps.skill_level,'preference',ps.preference) order by ps.sport_id)
 from sportmap.player_sports ps where ps.user_id=p.user_id),'[]'::jsonb))
 from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
 where p.user_id=sportmap.aa_public_recipient(auth.uid(),target_profile)
$$;
revoke all on function public.sportmap_public_player_profile(uuid) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_public_player_profile(uuid) to authenticated;

create function public.sportmap_set_profile_visibility(mode text) returns text
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); profile sportmap.player_profiles%rowtype;
begin
 if actor is null or not sportmap.aa_profile_policy() then return 'unavailable'; end if;
 if mode is null or mode not in ('hidden','area','profile') then return 'invalid'; end if;
 select * into profile from sportmap.player_profiles where user_id=actor for update;
 if not found then return 'unavailable'; end if;
 if mode<>'hidden' and (profile.play_cell is null or not exists(select from sportmap.player_sports where user_id=actor)) then return 'invalid'; end if;
 update sportmap.player_profiles set visible=(mode<>'hidden'),disclose_profile=case when mode='hidden' then disclose_profile else mode='profile' end where user_id=actor;
 return 'saved';
end $$;
revoke all on function public.sportmap_set_profile_visibility(text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_set_profile_visibility(text) to authenticated;
CREATE OR REPLACE FUNCTION public.sportmap_find_players_in_area(country text, target_sport text, search_cell text, radius_km integer, target_level text DEFAULT NULL::text, target_time text DEFAULT NULL::text, target_style text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'time',p.play_time,'style',p.play_style,'demo',p.is_demo
  ) end order by md5(actor::text || coalesce(g.invite_token,p.id)::text),p.id),'[]'::jsonb) into found_players
  from limited p join grants g on g.target_id=p.user_id;
  return jsonb_build_object('status','ok','players',found_players,'expiresAt',floor(extract(epoch from tick+interval '20 seconds')*1000));
end $function$;
CREATE OR REPLACE FUNCTION public.sportmap_invite_player(target_profile uuid, target_sport text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid := auth.uid(); recipient uuid; grant_row sportmap.player_discovery_grants%rowtype; min_group integer;
begin
  if actor is null then return 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-invite:' || actor::text,0));
  if sportmap.aa_public_recipient(actor,target_profile,target_sport) is not null then
    -- Explicitly opening a public profile grants no private fields. Current checks below still run under locks.
    insert into sportmap.player_discovery_grants(viewer_id,target_id,sport_id,expires_at)
    values(actor,sportmap.aa_public_recipient(actor,target_profile,target_sport),target_sport,clock_timestamp()+interval '5 minutes')
    on conflict(viewer_id,target_id,sport_id) do update set expires_at=excluded.expires_at,invite_token=null,
      filter_level=null,filter_time=null,filter_style=null;
  end if;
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
    and ((sportmap.aa_profile_policy() and p.disclose_profile) or (select count(*) from sportmap.player_profiles other join sportmap.player_sports os on os.user_id=other.user_id and os.sport_id=target_sport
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
    )>=co.player_min_group);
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
end $function$;
CREATE OR REPLACE FUNCTION public.sportmap_start_direct_chat(target_game_id text, target_profile uuid, target_sport text, message_text text, client_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid:=auth.uid(); recipient uuid; chosen_sport text; outcome text;
  invitation sportmap.player_invites%rowtype;
  previous sportmap.player_messages%rowtype;
  clean_text text:=btrim(replace(replace(message_text,chr(13)||chr(10),chr(10)),chr(13),chr(10)), ' '||chr(10));
begin
  if actor is null then return jsonb_build_object('status','forbidden'); end if;
  if (target_game_id is null)=(target_profile is null) or client_request_id is null
    or (message_text is not null and (char_length(clean_text) not between 1 and 500
    or replace(clean_text,chr(10),'') ~ '[[:cntrl:]]'))
  then return jsonb_build_object('status','invalid'); end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-invite:'||actor::text,0));
  if target_game_id is not null then
    select g.host_user_id,g.sport_id into recipient,chosen_sport
    from sportmap.games g join sportmap.venues v on v.id=g.venue_id and v.is_public
    join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code and co.game_chat_enabled
    where g.id=target_game_id and g.status='open' and g.starts_at>now()
      and g.host_user_id is not null and g.host_user_id<>actor for share of g;
  else
    if sportmap.aa_profile_policy() then
      recipient:=sportmap.aa_public_recipient(actor,target_profile,target_sport);
      if recipient is not null then chosen_sport:=target_sport; end if;
    end if;
    if recipient is null then
    select grants.target_id,target_sport into recipient,chosen_sport
    from sportmap.player_discovery_grants grants join sportmap.player_profiles p on p.user_id=grants.target_id
    where grants.viewer_id=actor and grants.sport_id=target_sport and grants.expires_at>clock_timestamp()
      and coalesce(grants.invite_token,p.id)=target_profile
      and p.visible and p.play_cell is not null
      and (grants.invite_token is not null or not sportmap.aa_profile_policy() or sportmap.aa_public_recipient(actor,target_profile,target_sport) is not null);
    end if;
  end if;
  if recipient is null or recipient=actor then return jsonb_build_object('status','unavailable'); end if;

  -- Serialize opposite-direction starts as well as retries by one sender.
  perform pg_advisory_xact_lock(hashtextextended('sportmap:direct-pair:'||least(actor,recipient)::text||greatest(actor,recipient)::text,0));
  select * into invitation from sportmap.player_invites i
    where least(i.sender_id,i.recipient_id)=least(actor,recipient)
      and greatest(i.sender_id,i.recipient_id)=greatest(actor,recipient) for update;
  if target_game_id is not null and invitation.status in('pending','declined','withdrawn')
    and invitation.created_at<now()-interval '7 days' then
    if (select count(*) from sportmap.player_invites where sender_id=actor and created_at>now()-interval '1 day')>=8
      then return jsonb_build_object('status','limited'); end if;
    update sportmap.player_invites set id=gen_random_uuid(),sender_id=actor,recipient_id=recipient,
      sport_id=chosen_sport,status='pending',created_at=now(),source_game_id=target_game_id,allows_opening=true
      where id=invitation.id returning * into invitation;
  end if;
  if target_profile is not null and invitation.status is distinct from 'accepted' then
    -- Reuse the complete Finder grant/TTL/group/visibility/block authorization.
    outcome:=public.sportmap_invite_player(target_profile,target_sport);
    if outcome not in('sent','existing') then return jsonb_build_object('status',outcome); end if;
    select * into invitation from sportmap.player_invites i
      where least(i.sender_id,i.recipient_id)=least(actor,recipient)
        and greatest(i.sender_id,i.recipient_id)=greatest(actor,recipient) for update;
  elsif invitation.id is null then
    if (select count(*) from sportmap.player_invites where sender_id=actor and created_at>now()-interval '1 day')>=8
      then return jsonb_build_object('status','limited'); end if;
    insert into sportmap.player_invites(sender_id,recipient_id,sport_id,source_game_id)
      values(actor,recipient,chosen_sport,target_game_id) returning * into invitation;
  end if;
  if invitation.status='accepted' then
    if message_text is null then return jsonb_build_object('status','opened','id',invitation.id); end if;
    outcome:=public.sportmap_send_player_message(invitation.id,clean_text,client_request_id);
    return jsonb_build_object('status',case when outcome='saved' then 'opened' else outcome end,'id',invitation.id);
  end if;
  if invitation.status<>'pending' or invitation.created_at<=now()-interval '7 days'
    then return jsonb_build_object('status','unavailable'); end if;
  if invitation.sender_id<>actor then return jsonb_build_object('status','existing','id',invitation.id); end if;
  update sportmap.player_invites set allows_opening=true where id=invitation.id;
  if message_text is null then return jsonb_build_object('status','opened','id',invitation.id); end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-message:'||actor::text,0));
  select * into previous from sportmap.player_messages where sender_id=actor and request_id=client_request_id;
  if found then
    if previous.invite_id=invitation.id and previous.body=clean_text
      then return jsonb_build_object('status','opened','id',invitation.id); end if;
    return jsonb_build_object('status','invalid');
  end if;
  if exists(select from sportmap.player_messages where invite_id=invitation.id)
    then return jsonb_build_object('status','existing','id',invitation.id); end if;
  if (select count(*) from sportmap.player_messages where sender_id=actor and sent_at>now()-interval '1 minute')>=20
    then return jsonb_build_object('status','limited'); end if;
  insert into sportmap.player_messages(invite_id,sender_id,body,request_id)
    values(invitation.id,actor,clean_text,client_request_id);
  return jsonb_build_object('status','opened','id',invitation.id);
end $function$;
CREATE OR REPLACE FUNCTION public.sportmap_avatar_finder_current(actor uuid, target_profile uuid, target_sport text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select a.object_id from sportmap.avatar_uploads a join sportmap.player_profiles p on p.user_id=a.owner_id and not p.is_demo
  where sportmap.aa_profile_policy() and a.owner_id=sportmap.aa_public_recipient(actor,target_profile,target_sport)
    and a.media_slot=0 and a.state='active' and a.share_in_finder
  union all
  select legacy.object_id from (
  select a.object_id
  from sportmap.player_profiles p
  join sportmap.avatar_uploads a on a.owner_id = p.user_id and a.media_slot = 0
    and a.state = 'active' and a.share_in_finder
  join sportmap.player_discovery_grants g on g.target_id = p.user_id and g.viewer_id = actor
    and g.sport_id = target_sport and g.invite_token is null and g.expires_at > clock_timestamp()
  join sportmap.cities c on c.id = p.city_id
  join sportmap.countries co on co.code = c.country_code and co.player_discovery_enabled
  join sportmap.player_sports ps on ps.user_id = p.user_id and ps.sport_id = g.sport_id
  where p.id = target_profile and p.visible and p.disclose_profile and not p.is_demo and p.play_cell is not null
    and (g.filter_level is null or ps.skill_level = g.filter_level)
    and (g.filter_time is null or p.play_time in ('flexible',g.filter_time))
    and (g.filter_style is null or p.play_style = g.filter_style)
    and not exists (
      select from sportmap.player_invites i where i.status = 'blocked'
        and least(i.sender_id,i.recipient_id) = least(actor,p.user_id)
        and greatest(i.sender_id,i.recipient_id) = greatest(actor,p.user_id)
    )
    and (
      select count(*) from sportmap.player_profiles other
      join sportmap.player_sports os on os.user_id = other.user_id and os.sport_id = g.sport_id
      join sportmap.cities oc on oc.id = other.city_id and oc.country_code = c.country_code
      where other.play_cell = p.play_cell and other.visible and other.disclose_profile and other.user_id <> actor
        and (g.filter_level is null or os.skill_level = g.filter_level)
        and (g.filter_time is null or other.play_time in ('flexible',g.filter_time))
        and (g.filter_style is null or other.play_style = g.filter_style)
        and not exists (
          select from sportmap.player_invites i where i.status = 'blocked'
            and least(i.sender_id,i.recipient_id) = least(actor,other.user_id)
            and greatest(i.sender_id,i.recipient_id) = greatest(actor,other.user_id)
        )
    ) >= co.player_min_group

) legacy where not sportmap.aa_profile_policy()
$function$;
