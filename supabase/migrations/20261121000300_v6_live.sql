create index v6_unread_game_idx on sportmap.game_inbox(recipient_id,event_id) where read_at is null;
create index v6_unread_update_idx on sportmap.user_notifications(recipient_id,id) where read_at is null;

-- Access tokens can outlive logout. The session row is checked on every read,
-- including reads inside an existing stream.
create function sportmap.v6_live_session() returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare session_key text;
begin
  if not public.sportmap_account_access() then return false; end if;
  session_key:=nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id';
  if session_key is null or session_key !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then return false; end if;
  return exists(select from auth.sessions s where s.id=session_key::uuid and s.user_id=auth.uid()
    and (s.not_after is null or s.not_after>statement_timestamp()));
end $$;

create function public.sportmap_v6_explore_activity() returns jsonb
language sql stable security definer set search_path = '' as $$
  with upcoming as (
    select m.game_id,m.title,m.starts_at,m.time_zone,m.status,m.reconfirm_by
    from public.sportmap_my_slots() m where m.starts_at>statement_timestamp()
      and m.status in ('confirmed','offered','needs_reconfirmation')
  )
  select jsonb_build_object(
    'urgent',(select to_jsonb(item) from upcoming item where item.status in ('offered','needs_reconfirmation')
      order by item.reconfirm_by nulls last,item.starts_at,item.game_id limit 1),
    'next',(select to_jsonb(item) from upcoming item where item.status='confirmed'
      order by item.starts_at,item.game_id limit 1)
  )
  where public.sportmap_account_access() and exists(select from sportmap.v6_capability where enabled)
$$;

create function sportmap.v6_live_activity(actor uuid) returns text
language sql stable set search_path = '' as $$
  select md5(jsonb_build_array(
    (select jsonb_agg(to_jsonb(s) order by s.starts_at,s.game_id) from (
      select game_id,starts_at,status,schedule_revision,reconfirm_by from public.sportmap_my_slots()
      order by starts_at desc,game_id limit 100
    ) s),
    (select jsonb_agg(to_jsonb(q) order by q.game_id,q.player_id) from (
      select game_id,player_id,status,schedule_revision from public.sportmap_host_queue_v2()
      order by game_id,player_id limit 100
    ) q),
    (select jsonb_agg(to_jsonb(h) order by h.starts_at,h.game_id) from (
      select game_id,starts_at,state,open_slots from public.sportmap_hosted_games()
      order by starts_at desc,game_id limit 50
    ) h),
    (select jsonb_agg(to_jsonb(group_row) order by group_row.starts_at,group_row.id) from (
      select o.id,o.starts_at,o.cancelled from sportmap.sport_group_occurrences o
      where o.starts_at>=statement_timestamp()-interval '1 day' and (
        exists(select from sportmap.sport_groups g where g.id=o.group_id and g.owner_id=actor) or
        exists(select from sportmap.sport_group_members m where m.group_id=o.group_id and m.user_id=actor and m.approved)
      ) order by o.starts_at,o.id limit 40
    ) group_row)
  )::text)
$$;

create function public.sportmap_v6_live_snapshot(scope text, target text, cards text[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); stamp timestamptz:=statement_timestamp();
  update_unread int; game_unread int; inbox text; fingerprint text; newest text; rights text;
  permitted boolean:=true; slots jsonb; catalog text;
begin
  if not exists(select from sportmap.v6_capability where enabled and live_enabled) then return '{"status":"disabled"}'; end if;
  if not sportmap.v6_live_session() then return '{"status":"session"}'; end if;
  if coalesce(scope,'') not in ('inbox','activity','home','game','game-chat','direct-chat','feedback','session')
    or coalesce(cardinality(cards),0)>24 or (scope<>'home' and coalesce(cardinality(cards),0)>0)
    or exists(select from unnest(cards) as watch(game_id) where game_id is null or game_id !~ '^[a-zA-Z0-9-]{1,80}$')
    or (scope in ('game','game-chat') and coalesce(target,'') !~ '^[a-zA-Z0-9-]{1,80}$')
    or (scope='direct-chat' and coalesce(target,'') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$') then return '{"status":"invalid"}'; end if;

  select count(*) into game_unread from (select from sportmap.game_inbox where recipient_id=actor and read_at is null limit 100) items;
  select count(*) into update_unread from (select from sportmap.user_notifications where recipient_id=actor and read_at is null limit 100) items;
  if scope in ('inbox','activity','home') then
    inbox:=md5(jsonb_build_array(game_unread,update_unread,
      (select max(event_id) from sportmap.game_inbox where recipient_id=actor),
      (select max(id) from sportmap.user_notifications where recipient_id=actor),
      (select jsonb_agg(to_jsonb(i) order by i.id) from (
        select id,status from sportmap.player_invites where actor in (sender_id,recipient_id) order by created_at desc,id limit 30
      ) i))::text);
  end if;
  case scope
    when 'home' then
      select coalesce(r.revision,0)::text into catalog
      from sportmap.player_profiles p left join sportmap.v6_catalog_revisions r on r.city_id=p.city_id where p.user_id=actor;
      select coalesce(jsonb_object_agg(requested.game_id,case when detail.state is not null then
        jsonb_build_object('openSlots',detail.open_slots,'state',detail.state,'acceptsRequests',detail.accepts_requests) end),'{}') into slots
      from unnest(coalesce(cards,'{}')) as requested(game_id)
      left join sportmap.games g on g.id=requested.game_id and not sportmap.group_blocked(actor,g.host_user_id)
        and not exists(select from sportmap.account_restrictions r where r.user_id=g.host_user_id)
      left join lateral sportmap.public_game(g.id) detail on true;
      fingerprint:=md5(public.sportmap_v6_explore_activity()::text);
    when 'activity' then fingerprint:=sportmap.v6_live_activity(actor);
    when 'game' then
      select md5(jsonb_build_array(d.state,d.open_slots,d.accepts_requests,d.schedule_revision,d.title,
        p.status,p.offer_expires_at>stamp)::text) into fingerprint
      from sportmap.public_game(target) d
      left join sportmap.participations p on p.game_id=target and p.player_id=actor;
      permitted:=fingerprint is not null;
    when 'game-chat' then
      permitted:=sportmap.can_read_game_chat(target,actor);
      if permitted then
        select max(id)::text,md5(coalesce(string_agg(id::text,',' order by id),'')) into newest,fingerprint
        from (select m.id from sportmap.game_messages m where m.game_id=target
          and not sportmap.group_blocked(actor,m.sender_id) order by m.id desc limit 50) visible;
        select md5(coalesce(string_agg(i.id::text,',' order by i.id),''))
          into rights from sportmap.player_invites i where i.status='blocked' and actor in (i.sender_id,i.recipient_id);
      end if;
    when 'direct-chat' then
      permitted:=sportmap.can_read_direct_chat(target::uuid,actor);
      if permitted then
        select max(id)::text,md5(coalesce(string_agg(id::text,',' order by id),'')) into newest,fingerprint
        from (select m.id from sportmap.player_messages m where m.invite_id=target::uuid order by m.id desc limit 50) visible;
        select status into rights from sportmap.player_invites where id=target::uuid;
      end if;
    when 'inbox' then fingerprint:=inbox;
    when 'feedback' then fingerprint:=sportmap.v6_feedback_live_revision(actor);
    else null;
  end case;
  return jsonb_build_object('status','ok','observedAt',floor(extract(epoch from stamp)*1000),'unread',least(game_unread+update_unread,100),
    'access',permitted,'revision',fingerprint,'rights',rights,'latest',newest,'inbox',inbox,'catalog',catalog,'slots',slots);
end $$;

revoke all on function sportmap.v6_live_session(), sportmap.v6_live_activity(uuid),
  public.sportmap_v6_explore_activity(), public.sportmap_v6_live_snapshot(text,text,text[])
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_v6_explore_activity(), public.sportmap_v6_live_snapshot(text,text,text[]) to authenticated;
notify pgrst, 'reload schema';
