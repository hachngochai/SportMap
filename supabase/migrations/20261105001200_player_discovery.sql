alter table sportmap.countries add column player_discovery_enabled boolean not null default false;

create table sportmap.player_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  city_id text not null references sportmap.cities,
  private_area_note text not null default '' check (char_length(private_area_note) <= 180),
  visible boolean not null default false,
  play_time text not null default 'flexible' check (play_time in ('flexible','weekday-evening','weekend')),
  play_style text not null default 'social' check (play_style in ('social','practice','beginner-friendly')),
  is_demo boolean not null default false
);
alter table sportmap.player_profiles enable row level security;
create index player_profiles_visible_city_idx on sportmap.player_profiles (city_id) where visible;

create table sportmap.player_sports (
  user_id uuid not null references sportmap.player_profiles on delete cascade,
  sport_id text not null references sportmap.sports,
  primary key (user_id, sport_id)
);
alter table sportmap.player_sports enable row level security;
create index player_sports_sport_idx on sportmap.player_sports (sport_id, user_id);

create table sportmap.player_search_limits (
  user_id uuid primary key references auth.users on delete cascade,
  minute_bucket timestamptz not null,
  uses integer not null
);
alter table sportmap.player_search_limits enable row level security;

create table sportmap.player_invites (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references sportmap.player_profiles on delete cascade,
  recipient_id uuid not null references sportmap.player_profiles on delete cascade,
  sport_id text not null references sportmap.sports,
  status text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn','blocked')),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
alter table sportmap.player_invites enable row level security;
create unique index player_invites_pair_idx on sportmap.player_invites (least(sender_id,recipient_id), greatest(sender_id,recipient_id));
create index player_invites_sender_idx on sportmap.player_invites (sender_id, created_at desc);
create index player_invites_recipient_idx on sportmap.player_invites (recipient_id, created_at desc);

create function public.sportmap_my_player_profile()
returns table (city_id text, visible boolean, play_time text, play_style text, sports text[], private_area_note text)
language sql stable security definer set search_path = ''
as $$
  select p.city_id, p.visible, p.play_time, p.play_style,
    array(select ps.sport_id from sportmap.player_sports ps where ps.user_id = p.user_id order by ps.sport_id), p.private_area_note
  from sportmap.player_profiles p where p.user_id = (select auth.uid())
$$;

create function public.sportmap_save_player_profile(
  target_city text, make_visible boolean, target_time text, target_style text, sport_ids text[], area_note text default ''
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null then return 'forbidden'; end if;
  if area_note is null or char_length(area_note) > 180 or area_note ~ '[[:cntrl:]]'
    or make_visible is null or coalesce(target_time,'') not in ('flexible','weekday-evening','weekend')
    or coalesce(target_style,'') not in ('social','practice','beginner-friendly')
    or coalesce(cardinality(sport_ids), 0) not between 1 and 5
    or (select count(distinct id) from unnest(sport_ids) id) <> cardinality(sport_ids)
    or exists (select from unnest(sport_ids) as item(id) where not exists (select from sportmap.sports s where s.id = item.id))
    or not exists (
      select from sportmap.cities c join sportmap.countries co on co.code = c.country_code
      where c.id = target_city and co.player_discovery_enabled
    )
  then return 'invalid'; end if;

  insert into sportmap.player_profiles (user_id,city_id,visible,play_time,play_style,private_area_note)
  values (actor,target_city,make_visible,target_time,target_style,btrim(area_note))
  on conflict (user_id) do update
  set city_id = excluded.city_id, visible = excluded.visible, play_time = excluded.play_time, play_style = excluded.play_style,
    private_area_note = excluded.private_area_note;
  delete from sportmap.player_sports where user_id = actor and sport_id <> all(sport_ids);
  insert into sportmap.player_sports (user_id,sport_id)
    select actor, id from unnest(sport_ids) id on conflict do nothing;
  if not make_visible then
    update sportmap.player_invites set status = 'withdrawn'
    where status = 'pending' and actor in (sender_id, recipient_id);
  end if;
  return 'saved';
end
$$;

create function public.sportmap_find_players(
  country text, target_sport text, pin_lng double precision, pin_lat double precision, radius_km integer
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  bucket timestamptz := date_trunc('minute', clock_timestamp());
  pin extensions.geography;
  found_players jsonb;
  usage_count integer;
begin
  if actor is null then return jsonb_build_object('status','forbidden'); end if;
  if not coalesce(pin_lng between -180 and 180 and pin_lat between -85 and 85 and radius_km in (1,3,5,10), false)
    or not exists (select from sportmap.countries c where c.code = country and c.player_discovery_enabled)
    or not exists (select from sportmap.sports s where s.id = target_sport)
  then return jsonb_build_object('status','invalid'); end if;

  insert into sportmap.player_search_limits as limits (user_id, minute_bucket, uses)
  values (actor,bucket,1)
  on conflict (user_id) do update set minute_bucket = excluded.minute_bucket,
    uses = case when limits.minute_bucket = excluded.minute_bucket then limits.uses + 1 else 1 end
    where limits.minute_bucket <> excluded.minute_bucket or limits.uses < 12
  returning uses into usage_count;
  if not found then return jsonb_build_object('status','limited'); end if;

  pin := extensions.st_setsrid(extensions.st_makepoint(pin_lng,pin_lat),4326)::extensions.geography;
  with candidates as (
    select p.id, p.city_id, c.name_vi, p.play_time, p.play_style, p.is_demo,
      count(*) over (partition by p.city_id) as group_size
    from sportmap.cities c
    join sportmap.player_profiles p on p.city_id = c.id and p.visible and p.user_id <> actor
    join sportmap.player_sports ps on ps.user_id = p.user_id and ps.sport_id = target_sport
    where c.country_code = country and extensions.st_dwithin(c.bounds::extensions.geography, pin, radius_km * 1000)
      and not exists (select from sportmap.player_invites i where i.status = 'blocked'
        and least(i.sender_id,i.recipient_id) = least(actor,p.user_id)
        and greatest(i.sender_id,i.recipient_id) = greatest(actor,p.user_id))
  ), limited as (
    select * from candidates where group_size >= 3
    order by md5(actor::text || id::text), id limit 18
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',id, 'alias','Bạn chơi ' || upper(left(id::text,6)), 'city',name_vi,
    'time',play_time, 'style',play_style, 'demo',is_demo
  ) order by md5(actor::text || id::text), id),'[]') into found_players from limited;
  return jsonb_build_object('status','ok','players',found_players);
end
$$;

create function public.sportmap_invite_player(target_profile uuid, target_sport text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  recipient uuid;
begin
  if actor is null then return 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-invite:' || actor::text,0));
  select p.user_id into recipient
  from sportmap.player_profiles p
  join sportmap.cities c on c.id = p.city_id
  join sportmap.countries co on co.code = c.country_code and co.player_discovery_enabled
  join sportmap.player_sports ps on ps.user_id = p.user_id and ps.sport_id = target_sport
  where p.id = target_profile and p.visible and p.user_id <> actor
    and exists (
      select from sportmap.player_profiles a
      join sportmap.player_sports interest on interest.user_id = a.user_id and interest.sport_id = target_sport
      join sportmap.cities ac on ac.id = a.city_id and ac.country_code = c.country_code
      where a.user_id = actor and a.visible
    )
    and (select count(*) from sportmap.player_profiles other
         join sportmap.player_sports os on os.user_id = other.user_id and os.sport_id = target_sport
         where other.city_id = p.city_id and other.visible and other.user_id <> actor) >= 3;
  if recipient is null then return 'unavailable'; end if;
  if (select count(*) from sportmap.player_invites where sender_id = actor and created_at >= now() - interval '1 day') >= 8
  then return 'limited'; end if;

  insert into sportmap.player_invites as existing (sender_id,recipient_id,sport_id)
  values (actor,recipient,target_sport)
  on conflict (least(sender_id,recipient_id), greatest(sender_id,recipient_id)) do update
    set id = excluded.id, sender_id = excluded.sender_id, recipient_id = excluded.recipient_id,
        sport_id = excluded.sport_id, status = 'pending', created_at = excluded.created_at
    where existing.status in ('pending','declined','withdrawn') and existing.created_at < now() - interval '7 days';
  return case when found then 'sent' else 'existing' end;
end
$$;

create function public.sportmap_my_player_invites()
returns table (id uuid, alias text, sport text, incoming boolean, state text)
language sql stable security definer set search_path = ''
as $$
  select i.id, 'Bạn chơi ' || upper(left(p.id::text,6)), s.name_vi, i.recipient_id = a.id,
    case when i.status = 'pending' and i.created_at < now() - interval '7 days' then 'expired' else i.status end
  from (select auth.uid() as id) a
  join sportmap.player_invites i on a.id in (i.sender_id,i.recipient_id)
  join sportmap.player_profiles p on p.user_id = case when a.id = i.sender_id then i.recipient_id else i.sender_id end
  join sportmap.sports s on s.id = i.sport_id
  order by i.created_at desc, i.id limit 30
$$;

create function public.sportmap_answer_player_invite(target_invite uuid, answer text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null then return 'forbidden'; end if;
  if answer = 'blocked' then
    update sportmap.player_invites set status = answer
    where id = target_invite and actor in (sender_id,recipient_id) and status in ('pending','accepted');
  elsif answer = 'withdrawn' then
    update sportmap.player_invites set status = answer
    where id = target_invite and sender_id = actor and status = 'pending';
  elsif answer in ('accepted','declined') then
    update sportmap.player_invites i set status = answer
    where i.id = target_invite and i.recipient_id = actor and i.status = 'pending'
      and i.created_at >= now() - interval '7 days'
      and (answer = 'declined' or (
        select count(*) from sportmap.player_profiles p where p.user_id in (i.sender_id,i.recipient_id) and p.visible
      ) = 2);
  else return 'invalid';
  end if;
  return case when found then 'saved' else 'unavailable' end;
end
$$;

revoke all on function public.sportmap_my_player_profile() from public, anon, authenticated;
grant execute on function public.sportmap_my_player_profile() to authenticated;
revoke all on function public.sportmap_save_player_profile(text,boolean,text,text,text[],text) from public, anon, authenticated;
grant execute on function public.sportmap_save_player_profile(text,boolean,text,text,text[],text) to authenticated;
revoke all on function public.sportmap_find_players(text,text,double precision,double precision,integer) from public, anon, authenticated;
grant execute on function public.sportmap_find_players(text,text,double precision,double precision,integer) to authenticated;
revoke all on function public.sportmap_invite_player(uuid,text) from public, anon, authenticated;
grant execute on function public.sportmap_invite_player(uuid,text) to authenticated;
revoke all on function public.sportmap_my_player_invites() from public, anon, authenticated;
grant execute on function public.sportmap_my_player_invites() to authenticated;
revoke all on function public.sportmap_answer_player_invite(uuid,text) from public, anon, authenticated;
grant execute on function public.sportmap_answer_player_invite(uuid,text) to authenticated;

create table sportmap.player_messages (
  id bigint generated always as identity primary key,
  invite_id uuid not null references sportmap.player_invites on delete cascade,
  sender_id uuid not null references sportmap.player_profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  sent_at timestamptz not null default clock_timestamp()
);
alter table sportmap.player_messages enable row level security;
create index player_messages_thread_idx on sportmap.player_messages (invite_id,id desc);
create index player_messages_sender_idx on sportmap.player_messages (sender_id,sent_at desc);

create function public.sportmap_player_thread(target_invite uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('alias', 'Bạn chơi ' || upper(left(p.id::text,6)), 'messages',
    coalesce((
      select jsonb_agg(jsonb_build_object('id',m.id::text,'mine',m.sender_id = a.id,'text',m.body) order by m.id)
      from (select * from sportmap.player_messages msg where msg.invite_id = i.id order by msg.id desc limit 50) m
    ), '[]'::jsonb))
  from (select auth.uid() as id) a
  join sportmap.player_invites i on i.id = target_invite and i.status = 'accepted'
    and a.id in (i.sender_id,i.recipient_id)
  join sportmap.player_profiles p on p.user_id = case when a.id = i.sender_id then i.recipient_id else i.sender_id end
$$;

create function public.sportmap_send_player_message(target_invite uuid, message_text text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  clean_text text := btrim(replace(replace(message_text, chr(13) || chr(10), chr(10)), chr(13), chr(10)), ' ' || chr(10));
begin
  if actor is null then return 'forbidden'; end if;
  if clean_text is null or char_length(clean_text) not between 1 and 500
    or replace(clean_text, chr(10), '') ~ '[[:cntrl:]]' then return 'invalid'; end if;
  perform 1 from sportmap.player_invites where id = target_invite and status = 'accepted'
    and actor in (sender_id,recipient_id) for update;
  if not found then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:player-message:' || actor::text,0));
  if (select count(*) from sportmap.player_messages where sender_id = actor and sent_at > now() - interval '1 minute') >= 20
    then return 'limited'; end if;
  insert into sportmap.player_messages (invite_id,sender_id,body) values (target_invite,actor,clean_text);
  return 'saved';
end
$$;
revoke all on function public.sportmap_player_thread(uuid) from public, anon, authenticated;
grant execute on function public.sportmap_player_thread(uuid) to authenticated;
revoke all on function public.sportmap_send_player_message(uuid,text) from public, anon, authenticated;
grant execute on function public.sportmap_send_player_message(uuid,text) to authenticated;
