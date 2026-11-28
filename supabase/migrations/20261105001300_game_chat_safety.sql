alter table sportmap.countries
  add column game_chat_enabled boolean not null default false,
  add column safety_reports_enabled boolean not null default false;

create table sportmap.game_messages (
  id bigint generated always as identity primary key,
  game_id text not null references sportmap.games on delete cascade,
  sender_id uuid not null references auth.users on delete cascade,
  request_id uuid not null,
  body text not null check (char_length(body) between 1 and 500),
  sent_at timestamptz not null default clock_timestamp(),
  unique (sender_id, request_id)
);
alter table sportmap.game_messages enable row level security;
create index game_messages_thread_idx on sportmap.game_messages (game_id, id desc);
create index game_messages_sender_idx on sportmap.game_messages (sender_id, sent_at desc);

create function sportmap.can_read_game_chat(target_game_id text, actor uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from sportmap.games g
    join sportmap.venues v on v.id = g.venue_id and v.is_public
    join sportmap.cities c on c.id = v.city_id
    join sportmap.countries co on co.code = c.country_code and co.game_chat_enabled
    where g.id = target_game_id and g.status in ('open','closed','cancelled')
      and actor is not null and (g.host_user_id = actor or exists (
        select from sportmap.participations p
        where p.game_id = g.id and p.player_id = actor and p.status = 'confirmed'
      ))
  )
$$;
revoke all on function sportmap.can_read_game_chat(text,uuid) from public, anon, authenticated;

create function public.sportmap_game_thread(target_game_id text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'title',g.title_vi, 'time_zone',c.time_zone,
    'can_send',g.status in ('open','closed') and g.starts_at > now() - interval '1 day',
    'messages',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',m.id::text, 'mine',m.sender_id = a.id,
        'alias',case when m.sender_id = g.host_user_id then 'Chủ kèo'
          else 'Bạn chơi ' || upper(left(md5(m.sender_id::text || g.id),6)) end,
        'text',m.body, 'sent_at',m.sent_at
      ) order by m.id)
      from (
        select msg.* from sportmap.game_messages msg
        where msg.game_id = g.id and not exists (
          select from sportmap.player_invites i where i.status = 'blocked'
            and least(i.sender_id,i.recipient_id) = least(a.id,msg.sender_id)
            and greatest(i.sender_id,i.recipient_id) = greatest(a.id,msg.sender_id)
        )
        order by msg.id desc limit 50
      ) m
    ),'[]'::jsonb)
  )
  from (select auth.uid() as id) a
  join sportmap.games g on g.id = target_game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where sportmap.can_read_game_chat(g.id,a.id)
$$;

create function public.sportmap_send_game_message(target_game_id text, message_text text, client_request_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  previous sportmap.game_messages%rowtype;
  clean_text text := btrim(replace(replace(message_text, chr(13) || chr(10), chr(10)), chr(13), chr(10)), ' ' || chr(10));
begin
  if actor is null then return 'forbidden'; end if;
  if client_request_id is null or clean_text is null or char_length(clean_text) not between 1 and 500
    or replace(clean_text, chr(10), '') ~ '[[:cntrl:]]' then return 'invalid'; end if;

  -- The game lock serializes sending with withdrawal, cancellation and schedule changes.
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or not sportmap.can_read_game_chat(target_game_id,actor)
    or game.status not in ('open','closed') or game.starts_at <= now() - interval '1 day'
  then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:game-message:' || actor::text,0));
  select * into previous from sportmap.game_messages where sender_id = actor and request_id = client_request_id;
  if found then
    return case when previous.game_id = target_game_id and previous.body = clean_text then 'saved' else 'invalid' end;
  end if;
  if (select count(*) from sportmap.game_messages where sender_id = actor and sent_at > now() - interval '1 minute') >= 20
    then return 'limited'; end if;
  insert into sportmap.game_messages (game_id,sender_id,request_id,body)
  values (target_game_id,actor,client_request_id,clean_text);
  return 'saved';
end
$$;
revoke all on function public.sportmap_game_thread(text) from public, anon, authenticated;
grant execute on function public.sportmap_game_thread(text) to authenticated;
revoke all on function public.sportmap_send_game_message(text,text,uuid) from public, anon, authenticated;
grant execute on function public.sportmap_send_game_message(text,text,uuid) to authenticated;

alter table sportmap.player_messages add column request_id uuid;
create unique index player_messages_request_idx on sportmap.player_messages (sender_id,request_id);
drop function public.sportmap_send_player_message(uuid,text);

create function public.sportmap_send_player_message(target_invite uuid, message_text text, client_request_id uuid default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  previous sportmap.player_messages%rowtype;
  clean_text text := btrim(replace(replace(message_text, chr(13) || chr(10), chr(10)), chr(13), chr(10)), ' ' || chr(10));
begin
  if actor is null then return 'forbidden'; end if;
  if clean_text is null or char_length(clean_text) not between 1 and 500
    or replace(clean_text, chr(10), '') ~ '[[:cntrl:]]' then return 'invalid'; end if;
  perform 1 from sportmap.player_invites where id = target_invite and status = 'accepted'
    and actor in (sender_id,recipient_id) for update;
  if not found then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-message:' || actor::text,0));
  if client_request_id is not null then
    select * into previous from sportmap.player_messages where sender_id = actor and request_id = client_request_id;
    if found then
      return case when previous.invite_id = target_invite and previous.body = clean_text then 'saved' else 'invalid' end;
    end if;
  end if;
  if (select count(*) from sportmap.player_messages where sender_id = actor and sent_at > now() - interval '1 minute') >= 20
    then return 'limited'; end if;
  insert into sportmap.player_messages (invite_id,sender_id,body,request_id)
  values (target_invite,actor,clean_text,client_request_id);
  return 'saved';
end
$$;
revoke all on function public.sportmap_send_player_message(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.sportmap_send_player_message(uuid,text,uuid) to authenticated;

create table sportmap.safety_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users on delete cascade,
  target_kind text not null check (target_kind in ('game','profile','direct_message','game_message')),
  target_id text not null,
  reason text not null check (reason in ('harassment','spam','fraud','unsafe_location','incorrect_details','other')),
  evidence text not null default '' check (char_length(evidence) <= 500),
  created_at timestamptz not null default clock_timestamp(),
  status text not null default 'pending' check (status in ('pending','reviewed','dismissed'))
);
alter table sportmap.safety_reports enable row level security;
create unique index safety_reports_open_target_idx on sportmap.safety_reports (reporter_id,target_kind,target_id)
  where status = 'pending';
create index safety_reports_queue_idx on sportmap.safety_reports (created_at) where status = 'pending';
create index safety_reports_reporter_idx on sportmap.safety_reports (reporter_id,created_at desc);

create function public.sportmap_report_content(content_kind text, content_id text, report_reason text)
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
    where g.id = content_id and g.status in ('open','closed','cancelled');
  elsif content_kind = 'profile' then
    select c.country_code, '' into country_code,evidence_text
    from sportmap.player_profiles p join sportmap.cities c on c.id = p.city_id
    where p.id = content_id::uuid and p.user_id <> actor and (p.visible or exists (
      select from sportmap.player_invites i where actor in (i.sender_id,i.recipient_id)
        and p.user_id in (i.sender_id,i.recipient_id)
    ));
  elsif content_kind = 'direct_message' then
    select c.country_code,m.body into country_code,evidence_text
    from sportmap.player_messages m
    join sportmap.player_invites i on i.id = m.invite_id
    join sportmap.player_profiles p on p.user_id = m.sender_id
    join sportmap.cities c on c.id = p.city_id
    where m.id = content_id::bigint and m.sender_id <> actor
      and actor in (i.sender_id,i.recipient_id) and i.status in ('accepted','blocked');
  elsif content_kind = 'game_message' then
    select c.country_code,m.body into country_code,evidence_text
    from sportmap.game_messages m join sportmap.games g on g.id = m.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    where m.id = content_id::bigint and m.sender_id <> actor and sportmap.can_read_game_chat(g.id,actor);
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
  insert into sportmap.safety_reports (reporter_id,target_kind,target_id,reason,evidence)
  values (actor,content_kind,content_id,report_reason,coalesce(evidence_text,''));
  return 'saved';
end
$$;
revoke all on function public.sportmap_report_content(text,text,text) from public, anon, authenticated;
grant execute on function public.sportmap_report_content(text,text,text) to authenticated;

create function public.sportmap_can_use_game_chat(target_game_id text)
returns boolean
language sql stable security definer set search_path = ''
as $$ select sportmap.can_read_game_chat(target_game_id,auth.uid()) $$;
revoke all on function public.sportmap_can_use_game_chat(text) from public, anon, authenticated;
grant execute on function public.sportmap_can_use_game_chat(text) to authenticated;
