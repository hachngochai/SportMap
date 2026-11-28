alter table sportmap.games add column completed_at timestamptz;

create table sportmap.attendance (
  game_id text not null references sportmap.games on delete cascade,
  player_id uuid not null references auth.users on delete cascade,
  host_present boolean,
  player_present boolean,
  note text not null default '' check (char_length(note) <= 250),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (game_id,player_id)
);
alter table sportmap.attendance enable row level security;
create index attendance_player_idx on sportmap.attendance (player_id,game_id);

alter table sportmap.game_events drop constraint game_events_kind_check;
alter table sportmap.game_events add constraint game_events_kind_check check (kind in (
  'SlotRequested','PlayerJoined','SlotRejected','WaitlistOffered','GameRescheduled','GameCancelled','GameCompleted'
));

create function sportmap.trust_summary(actor uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with agreed as (
    select distinct on (g.host_user_id,(g.starts_at at time zone c.time_zone)::date)
      a.host_present,g.starts_at,g.id
    from sportmap.attendance a join sportmap.games g on g.id = a.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
    where a.player_id = actor and g.completed_at is not null and g.host_user_id is not null
      and a.host_present is not null and a.host_present = a.player_present
    order by g.host_user_id,(g.starts_at at time zone c.time_zone)::date,g.starts_at,g.id
  )
  select jsonb_build_object(
    'attended',count(*) filter (where host_present),
    'absent',count(*) filter (where not host_present),
    'score',case when count(*) >= 3 then round(100.0 * count(*) filter (where host_present) / count(*)) end
  ) from agreed
$$;
revoke all on function sportmap.trust_summary(uuid) from public,anon,authenticated;

create function public.sportmap_my_trust()
returns jsonb
language sql stable security definer set search_path = ''
as $$ select sportmap.trust_summary(auth.uid()) where auth.uid() is not null $$;

create function public.sportmap_complete_game(target_game text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); game sportmap.games%rowtype;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if game.completed_at is not null then return 'saved'; end if;
  if game.starts_at > now() or game.status not in ('open','closed')
    or not exists (select from sportmap.venues v join sportmap.cities c on c.id = v.city_id
      join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
      where v.id = game.venue_id and v.is_public) then return 'unavailable'; end if;
  update sportmap.games set completed_at = clock_timestamp(),status = 'closed' where id = target_game;
  insert into sportmap.game_events (game_id,kind,schedule_revision)
  values (target_game,'GameCompleted',game.schedule_revision);
  insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
  select p.player_id,'attendance','/games/' || target_game || '/attendance','attendance:' || target_game
  from sportmap.participations p where p.game_id = target_game and p.status = 'confirmed'
  on conflict do nothing;
  return 'saved';
end
$$;

create function public.sportmap_record_attendance(target_game text,target_player uuid,present boolean,explanation text default '')
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); game sportmap.games%rowtype;
begin
  explanation := replace(replace(explanation,chr(13) || chr(10),chr(10)),chr(13),chr(10));
  if actor is null then return 'forbidden'; end if;
  if present is null or explanation is null or char_length(explanation) > 250
    or replace(explanation,chr(10),'') ~ '[[:cntrl:]]' then return 'invalid'; end if;
  select * into game from sportmap.games where id = target_game for update;
  if not found or game.completed_at is null or game.starts_at < now() - interval '7 days'
    or not exists (select from sportmap.venues v join sportmap.cities c on c.id = v.city_id
      join sportmap.countries co on co.code = c.country_code and co.core_features_enabled where v.id = game.venue_id)
    then return 'unavailable'; end if;
  if game.host_user_id = actor then
    if not exists (select from sportmap.participations p where p.game_id = target_game
      and p.player_id = target_player and p.status = 'confirmed') then return 'unavailable'; end if;
    insert into sportmap.attendance (game_id,player_id,host_present) values (target_game,target_player,present)
    on conflict (game_id,player_id) do update set host_present = excluded.host_present,updated_at = clock_timestamp();
  elsif actor = target_player then
    if not exists (select from sportmap.participations p where p.game_id = target_game
      and p.player_id = actor and p.status = 'confirmed') then return 'unavailable'; end if;
    insert into sportmap.attendance (game_id,player_id,player_present,note) values (target_game,actor,present,btrim(explanation))
    on conflict (game_id,player_id) do update set player_present = excluded.player_present,
      note = excluded.note,updated_at = clock_timestamp();
  else return 'forbidden';
  end if;
  return 'saved';
end
$$;

create function public.sportmap_attendance_sheet(target_game text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('title',g.title_vi,'mine',g.host_user_id = actor.id,
    'completed',g.completed_at is not null,'can_complete',g.completed_at is null and g.starts_at <= now() and g.status in ('open','closed'),
    'can_edit',g.completed_at is not null and g.starts_at >= now() - interval '7 days',
    'players',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',p.player_id,'mine',p.player_id = actor.id,
        'alias',coalesce(nullif(profile.display_name,''),'Bạn chơi ' || upper(left(md5(p.player_id::text || g.id),6))),
        'host_present',a.host_present,'player_present',a.player_present,'note',a.note
      ) order by p.requested_at,p.player_id)
      from sportmap.participations p
      left join sportmap.player_profiles profile on profile.user_id = p.player_id
      left join sportmap.attendance a on a.game_id = p.game_id and a.player_id = p.player_id
      where p.game_id = g.id and p.status = 'confirmed' and (g.host_user_id = actor.id or p.player_id = actor.id)
    ),'[]'::jsonb))
  from (select auth.uid() as id) actor
  join sportmap.games g on g.id = target_game
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
  where actor.id is not null and (g.host_user_id = actor.id or exists (
    select from sportmap.participations p where p.game_id = g.id and p.player_id = actor.id and p.status = 'confirmed'
  )) and g.status <> 'cancelled'
$$;

revoke all on function public.sportmap_my_trust() from public,anon,authenticated;
grant execute on function public.sportmap_my_trust() to authenticated;

revoke all on function public.sportmap_complete_game(text) from public,anon,authenticated;
grant execute on function public.sportmap_complete_game(text) to authenticated;

revoke all on function public.sportmap_record_attendance(text,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.sportmap_record_attendance(text,uuid,boolean,text) to authenticated;

revoke all on function public.sportmap_attendance_sheet(text) from public,anon,authenticated;
grant execute on function public.sportmap_attendance_sheet(text) to authenticated;
create or replace function public.sportmap_find_players(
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
    select p.user_id, p.id, p.city_id, c.name_vi, p.play_time, p.play_style, p.is_demo, p.display_name, p.bio, ps.skill_level,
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
    'id',id, 'alias',coalesce(nullif(display_name,''),'Bạn chơi ' || upper(left(id::text,6))), 'bio',bio, 'level',skill_level, 'trust',sportmap.trust_summary(user_id), 'city',name_vi,
    'time',play_time, 'style',play_style, 'demo',is_demo
  ) order by md5(actor::text || id::text), id),'[]') into found_players from limited;
  return jsonb_build_object('status','ok','players',found_players);
end
$$;
