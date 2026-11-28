-- Private contact uses Auth identities; hosting a public game does not require
-- publishing a player profile. Existing blocks and the unique pair remain shared.
alter table sportmap.player_invites
  drop constraint player_invites_sender_id_fkey,
  drop constraint player_invites_recipient_id_fkey,
  add foreign key (sender_id) references auth.users(id) on delete cascade,
  add foreign key (recipient_id) references auth.users(id) on delete cascade,
  add column source_game_id text references sportmap.games(id) on delete cascade,
  add column allows_opening boolean not null default false;
alter table sportmap.player_messages
  drop constraint player_messages_sender_id_fkey,
  add foreign key (sender_id) references auth.users(id) on delete cascade;

-- Preserve the old profile-owned friendship cleanup; host contact is owned by
-- the Auth accounts and its public game rather than a discovery profile.
create function sportmap.cleanup_profile_friendships()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from sportmap.player_invites where source_game_id is null and old.user_id in(sender_id,recipient_id);
  return null;
end $$;
revoke all on function sportmap.cleanup_profile_friendships() from public,anon,authenticated;
create trigger cleanup_profile_friendships after delete on sportmap.player_profiles
  for each row execute function sportmap.cleanup_profile_friendships();

-- The existing Finder invitation RPC renews rejected/expired invitations by
-- replacing their ID. Remove only their old unaccepted opener before that update.
create function sportmap.clear_renewed_message_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.id<>old.id and old.status in('pending','declined','withdrawn') then
    delete from sportmap.player_messages where invite_id=old.id;
  end if;
  return new;
end $$;
revoke all on function sportmap.clear_renewed_message_request() from public,anon,authenticated;
create trigger clear_renewed_message_request before update of id on sportmap.player_invites
  for each row execute function sportmap.clear_renewed_message_request();

create function sportmap.direct_chat_alias(target_invite uuid, viewer uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case when i.status='accepted' or (p.visible and p.disclose_profile)
    then coalesce(nullif(p.display_name,''),case when i.source_game_id is not null and viewer=i.sender_id then 'Chủ kèo' else 'Bạn chơi' end)
    when i.source_game_id is not null and viewer=i.sender_id then 'Chủ kèo'
    else 'Bạn chơi ẩn danh' end
  from sportmap.player_invites i
  left join sportmap.player_profiles p on p.user_id=case when viewer=i.sender_id then i.recipient_id else i.sender_id end
  where i.id=target_invite and viewer in(i.sender_id,i.recipient_id)
$$;
revoke all on function sportmap.direct_chat_alias(uuid,uuid) from public,anon,authenticated;

create function sportmap.can_read_direct_chat(target_invite uuid, viewer uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select from sportmap.player_invites i
    left join sportmap.games g on g.id=i.source_game_id
    left join sportmap.venues v on v.id=g.venue_id
    left join sportmap.cities gc on gc.id=v.city_id
    left join sportmap.player_profiles p on p.user_id=i.recipient_id
    left join sportmap.cities pc on pc.id=p.city_id
    join sportmap.countries co on co.code=coalesce(gc.country_code,pc.country_code)
    where i.id=target_invite and viewer in(i.sender_id,i.recipient_id)
      and case when i.source_game_id is not null then co.game_chat_enabled else co.player_discovery_enabled end
      and (i.status='accepted' or (i.status='pending' and i.created_at>now()-interval '7 days'
        and ((i.allows_opening and viewer=i.sender_id) or exists(select from sportmap.player_messages m where m.invite_id=i.id)))))
$$;
revoke all on function sportmap.can_read_direct_chat(uuid,uuid) from public,anon,authenticated;

create function public.sportmap_start_direct_chat(target_game_id text, target_profile uuid, target_sport text,
  message_text text, client_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
    select grants.target_id,target_sport into recipient,chosen_sport
    from sportmap.player_discovery_grants grants join sportmap.player_profiles p on p.user_id=grants.target_id
    where grants.viewer_id=actor and grants.sport_id=target_sport and grants.expires_at>clock_timestamp()
      and coalesce(grants.invite_token,p.id)=target_profile;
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
end $$;

create function public.sportmap_my_player_invites_v2()
returns table(id uuid,alias text,sport text,incoming boolean,state text,has_chat boolean)
language sql stable security definer set search_path = '' as $$
  select old.id,old.alias,old.sport,old.incoming,old.state,sportmap.can_read_direct_chat(old.id,auth.uid())
  from public.sportmap_my_player_invites() old
$$;
revoke all on function public.sportmap_my_player_invites_v2() from public,anon,authenticated;
grant execute on function public.sportmap_my_player_invites_v2() to authenticated;
revoke all on function public.sportmap_start_direct_chat(text,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.sportmap_start_direct_chat(text,uuid,text,text,uuid) to authenticated;

create or replace function public.sportmap_answer_player_invite(target_invite uuid, answer text)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then return 'forbidden'; end if;
  if answer='blocked' then
    update sportmap.player_invites set status=answer where id=target_invite
      and actor in(sender_id,recipient_id) and status in('pending','accepted');
  elsif answer='withdrawn' then
    update sportmap.player_invites set status=answer where id=target_invite and sender_id=actor and status='pending';
  elsif answer in('accepted','declined') then
    update sportmap.player_invites i set status=answer
    where i.id=target_invite and i.recipient_id=actor and i.status='pending' and i.created_at>now()-interval '7 days'
      and (answer='declined' or (
        i.source_game_id is not null and exists(select from sportmap.games g
          join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
          join sportmap.countries co on co.code=c.country_code and co.game_chat_enabled where g.id=i.source_game_id)
      ) or (select count(*) from sportmap.player_profiles p where p.user_id in(i.sender_id,i.recipient_id) and p.visible)=2);
  else return 'invalid'; end if;
  return case when found then 'saved' else 'unavailable' end;
end $$;

create or replace function public.sportmap_player_thread_page(target_invite uuid, before_message bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('alias',sportmap.direct_chat_alias(i.id,a.id),
    'state',i.status,'incoming',i.recipient_id=a.id,'can_send',i.status='accepted','game_id',i.source_game_id,
    'can_open',i.status='pending' and i.sender_id=a.id and i.allows_opening
      and not exists(select from sportmap.player_messages msg where msg.invite_id=i.id),
    'page',(select jsonb_build_object('messages',coalesce(jsonb_agg(jsonb_build_object(
      'id',m.id::text,'mine',m.sender_id=a.id,'text',m.body) order by m.id) filter(where m.ordinal<=50),'[]'::jsonb),
      'older',case when count(*)>50 then (min(m.id) filter(where m.ordinal<=50))::text end)
      from(select msg.*,row_number() over(order by msg.id desc) as ordinal from sportmap.player_messages msg
        where msg.invite_id=i.id and (before_message is null or msg.id<before_message)
        order by msg.id desc limit 51) m))
  from(select auth.uid() as id) a join sportmap.player_invites i on i.id=target_invite
  where sportmap.can_read_direct_chat(i.id,a.id)
$$;

create or replace function public.sportmap_my_player_invites()
returns table(id uuid,alias text,sport text,incoming boolean,state text)
language sql stable security definer set search_path = '' as $$
  select i.id,sportmap.direct_chat_alias(i.id,a.id),s.name_vi,i.recipient_id=a.id,
    case when i.status='pending' and i.created_at<=now()-interval '7 days' then 'expired' else i.status end
  from(select auth.uid() as id) a join sportmap.player_invites i on a.id in(i.sender_id,i.recipient_id)
  join sportmap.sports s on s.id=i.sport_id order by i.created_at desc,i.id limit 30
$$;

create or replace function public.sportmap_my_conversations()
returns table(kind text,thread_id text,title text,preview text,latest_at timestamptz,has_unread_notice boolean)
language sql stable security definer set search_path = '' as $$
  with viewer as(select auth.uid() as id), game_ids as(
    select g.id from sportmap.games g join viewer a on g.host_user_id=a.id
    union select p.game_id from sportmap.participations p join viewer a on p.player_id=a.id where p.status='confirmed'
  ), game_threads as(
    select 'game'::text as kind,g.id as thread_id,g.title_vi as title,left(m.body,160) as preview,m.sent_at as latest_at,
      exists(select from sportmap.user_notifications n where n.recipient_id=a.id and n.kind='game_message'
        and n.dedup_key='group:'||m.id::text and n.read_at is null) as has_unread_notice
    from game_ids ids join sportmap.games g on g.id=ids.id cross join viewer a
    left join lateral(select msg.id,msg.body,msg.sent_at from sportmap.game_messages msg where msg.game_id=g.id
      and not exists(select from sportmap.player_invites i where i.status='blocked'
        and least(i.sender_id,i.recipient_id)=least(a.id,msg.sender_id)
        and greatest(i.sender_id,i.recipient_id)=greatest(a.id,msg.sender_id))
      order by msg.id desc limit 1) m on true
    where sportmap.can_read_game_chat(g.id,a.id) order by latest_at desc nulls last,g.id limit 30
  ), player_threads as(
    select case when i.status='pending' then 'request' else 'direct' end as kind,i.id::text as thread_id,
      sportmap.direct_chat_alias(i.id,a.id)||' · '||s.name_vi as title,left(m.body,160) as preview,
      coalesce(m.sent_at,i.created_at) as latest_at,
      exists(select from sportmap.user_notifications n where n.recipient_id=a.id and n.kind='direct_message'
        and n.dedup_key='direct:'||m.id::text and n.read_at is null) as has_unread_notice
    from viewer a join sportmap.player_invites i on a.id in(i.sender_id,i.recipient_id)
    join sportmap.sports s on s.id=i.sport_id
    left join lateral(select msg.id,msg.body,msg.sent_at from sportmap.player_messages msg
      where msg.invite_id=i.id order by msg.id desc limit 1) m on true
    where sportmap.can_read_direct_chat(i.id,a.id) order by latest_at desc,i.id limit 30
  ) select * from(select * from game_threads union all select * from player_threads) threads
    order by latest_at desc nulls last,kind,thread_id limit 30
$$;

create function sportmap.notify_message_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
  select case when i.sender_id=new.sender_id then i.recipient_id else i.sender_id end,
    'direct_message','/players/chat/'||i.id::text,'direct:'||new.id::text
  from sportmap.player_invites i
  left join sportmap.games g on g.id=i.source_game_id
  left join sportmap.venues v on v.id=g.venue_id
  left join sportmap.cities gc on gc.id=v.city_id
  left join sportmap.player_profiles p on p.user_id=new.sender_id
  left join sportmap.cities pc on pc.id=p.city_id
  join sportmap.countries co on co.code=coalesce(gc.country_code,pc.country_code) and co.core_features_enabled
  left join sportmap.notification_preferences pref
    on pref.user_id=case when i.sender_id=new.sender_id then i.recipient_id else i.sender_id end
  where i.id=new.invite_id and i.status in('pending','accepted') and coalesce(pref.messages,true)
  on conflict do nothing;
  return null;
end $$;
revoke all on function sportmap.notify_message_request() from public,anon,authenticated;
create trigger notify_message_request after insert on sportmap.player_messages
  for each row execute function sportmap.notify_message_request();

create function public.sportmap_report_direct_message(message_id bigint, report_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); country_code text; evidence_text text;
begin
  if actor is null then return 'forbidden'; end if;
  if message_id is null or message_id<1 or report_reason is null
    or report_reason not in('harassment','spam','fraud','unsafe_location','incorrect_details','other') then return 'invalid'; end if;
  select coalesce(gc.country_code,pc.country_code),m.body into country_code,evidence_text
  from sportmap.player_messages m join sportmap.player_invites i on i.id=m.invite_id
  left join sportmap.games g on g.id=i.source_game_id
  left join sportmap.venues v on v.id=g.venue_id
  left join sportmap.cities gc on gc.id=v.city_id
  left join sportmap.player_profiles p on p.user_id=m.sender_id
  left join sportmap.cities pc on pc.id=p.city_id
  where m.id=message_id and m.sender_id<>actor and actor in(i.sender_id,i.recipient_id)
    and i.status in('pending','accepted','blocked') for share of m;
  if country_code is null or not exists(select from sportmap.countries co where co.code=country_code and co.safety_reports_enabled)
    then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:report:'||actor::text,0));
  if exists(select from sportmap.safety_reports r where r.reporter_id=actor and r.target_kind='direct_message'
    and r.target_id=message_id::text and r.status='pending') then return 'saved'; end if;
  if (select count(*) from sportmap.safety_reports where reporter_id=actor and created_at>now()-interval '1 day')>=5
    then return 'limited'; end if;
  insert into sportmap.safety_reports(reporter_id,target_kind,target_id,reason,evidence,country_code)
    values(actor,'direct_message',message_id::text,report_reason,evidence_text,country_code);
  return 'saved';
end $$;
revoke all on function public.sportmap_report_direct_message(bigint,text) from public,anon,authenticated;
grant execute on function public.sportmap_report_direct_message(bigint,text) to authenticated;

create or replace function public.sportmap_send_player_message(target_invite uuid, message_text text, client_request_id uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); invitation sportmap.player_invites%rowtype;
  previous sportmap.player_messages%rowtype;
  clean_text text:=btrim(replace(replace(message_text,chr(13)||chr(10),chr(10)),chr(13),chr(10)), ' '||chr(10));
begin
  if actor is null then return 'forbidden'; end if;
  if clean_text is null or char_length(clean_text) not between 1 and 500
    or replace(clean_text,chr(10),'') ~ '[[:cntrl:]]' then return 'invalid'; end if;
  select * into invitation from sportmap.player_invites i where i.id=target_invite
    and actor in(i.sender_id,i.recipient_id) for update;
  if not found or not sportmap.can_read_direct_chat(target_invite,actor) then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-message:'||actor::text,0));
  if client_request_id is not null then
    select * into previous from sportmap.player_messages where sender_id=actor and request_id=client_request_id;
    if found then return case when previous.invite_id=target_invite and previous.body=clean_text then 'saved' else 'invalid' end; end if;
  end if;
  if invitation.status<>'accepted' and not(invitation.status='pending' and invitation.allows_opening
    and invitation.sender_id=actor and not exists(select from sportmap.player_messages where invite_id=target_invite))
    then return 'unavailable'; end if;
  if (select count(*) from sportmap.player_messages where sender_id=actor and sent_at>now()-interval '1 minute')>=20
    then return 'limited'; end if;
  insert into sportmap.player_messages(invite_id,sender_id,body,request_id) values(target_invite,actor,clean_text,client_request_id);
  return 'saved';
end $$;
