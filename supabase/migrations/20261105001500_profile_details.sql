alter table sportmap.player_profiles
  add column display_name text not null default '' check (char_length(display_name) <= 32 and sportmap.valid_game_description(display_name) and display_name !~ '[[:cntrl:]]'),
  add column bio text not null default '' check (char_length(bio) <= 180 and sportmap.valid_game_description(bio));
alter table sportmap.player_sports add column skill_level text;

create function public.sportmap_my_player_details()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('display_name',p.display_name,'bio',p.bio,
    'levels',coalesce((select jsonb_object_agg(s.sport_id,s.skill_level) from sportmap.player_sports s
      where s.user_id = p.user_id and s.skill_level is not null),'{}'::jsonb))
  from sportmap.player_profiles p where p.user_id = (select auth.uid())
$$;

create function public.sportmap_update_player_profile(
  target_city text,make_visible boolean,target_time text,target_style text,sport_ids text[],area_note text,
  nickname text,introduction text,sport_levels jsonb
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); saved text;
begin
  introduction := replace(replace(introduction,chr(13) || chr(10),chr(10)),chr(13),chr(10));
  if actor is null then return 'forbidden'; end if;
  if nickname is null or introduction is null or sport_levels is null
    or char_length(nickname) > 32 or nickname ~ '[[:cntrl:]]'
    or char_length(introduction) > 180 or not sportmap.valid_game_description(nickname)
    or not sportmap.valid_game_description(introduction) or jsonb_typeof(sport_levels) <> 'object'
  then return 'invalid'; end if;
  if exists (
    select from jsonb_each(sport_levels) item
    left join sportmap.sports s on s.id = item.key
    where s.id is null or not (item.key = any(sport_ids)) or
      (item.value <> 'null'::jsonb and (jsonb_typeof(item.value) <> 'string' or not (s.skill_levels ? (item.value #>> '{}'))))
  ) then return 'invalid'; end if;
  if not exists (select from sportmap.cities c join sportmap.countries co on co.code = c.country_code
    where c.id = target_city and co.core_features_enabled) then return 'unavailable'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:profile:' || actor::text,0));
  saved := public.sportmap_save_player_profile(target_city,make_visible,target_time,target_style,sport_ids,area_note);
  if saved <> 'saved' then return saved; end if;
  update sportmap.player_profiles set display_name = btrim(nickname),bio = btrim(introduction) where user_id = actor;
  update sportmap.player_sports s set skill_level = nullif(sport_levels ->> s.sport_id,'') where s.user_id = actor;
  return 'saved';
end
$$;
revoke all on function public.sportmap_my_player_details() from public,anon,authenticated;
grant execute on function public.sportmap_my_player_details() to authenticated;
revoke all on function public.sportmap_update_player_profile(text,boolean,text,text,text[],text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.sportmap_update_player_profile(text,boolean,text,text,text[],text,text,text,jsonb) to authenticated;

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
    select p.id, p.city_id, c.name_vi, p.play_time, p.play_style, p.is_demo, p.display_name, p.bio, ps.skill_level,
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
    'id',id, 'alias',coalesce(nullif(display_name,''),'Bạn chơi ' || upper(left(id::text,6))), 'bio',bio, 'level',skill_level, 'city',name_vi,
    'time',play_time, 'style',play_style, 'demo',is_demo
  ) order by md5(actor::text || id::text), id),'[]') into found_players from limited;
  return jsonb_build_object('status','ok','players',found_players);
end
$$;

create or replace function public.sportmap_my_player_invites()
returns table (id uuid, alias text, sport text, incoming boolean, state text)
language sql stable security definer set search_path = ''
as $$
  select i.id, coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6))), s.name_vi, i.recipient_id = a.id,
    case when i.status = 'pending' and i.created_at < now() - interval '7 days' then 'expired' else i.status end
  from (select auth.uid() as id) a
  join sportmap.player_invites i on a.id in (i.sender_id,i.recipient_id)
  join sportmap.player_profiles p on p.user_id = case when a.id = i.sender_id then i.recipient_id else i.sender_id end
  join sportmap.sports s on s.id = i.sport_id
  order by i.created_at desc, i.id limit 30
$$;

create or replace function public.sportmap_player_thread(target_invite uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('alias', coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6))), 'messages',
    coalesce((
      select jsonb_agg(jsonb_build_object('id',m.id::text,'mine',m.sender_id = a.id,'text',m.body) order by m.id)
      from (select * from sportmap.player_messages msg where msg.invite_id = i.id order by msg.id desc limit 50) m
    ), '[]'::jsonb))
  from (select auth.uid() as id) a
  join sportmap.player_invites i on i.id = target_invite and i.status = 'accepted'
    and a.id in (i.sender_id,i.recipient_id)
  join sportmap.player_profiles p on p.user_id = case when a.id = i.sender_id then i.recipient_id else i.sender_id end
$$;
