alter table sportmap.sport_group_members add column can_schedule boolean not null default false
  check (approved or not can_schedule);
alter table sportmap.sport_groups add column introduction text not null default ''
  check (char_length(introduction) <= 240 and sportmap.valid_game_description(introduction));

create function public.sportmap_group_profile(country text, target_group uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', g.name, 'kind', g.kind, 'introduction', g.introduction,
    'sport', s.name_vi, 'city', city.name_vi, 'mine', g.owner_id = actor.id,
    'canSchedule', m.can_schedule, 'members', case when g.owner_id = actor.id then (
      select coalesce(jsonb_agg(jsonb_build_object('id', gm.id, 'alias', gm.alias, 'canSchedule', gm.can_schedule)
        order by gm.alias,gm.id), '[]'::jsonb)
      from sportmap.sport_group_members gm where gm.group_id = g.id and gm.approved
        and gm.user_id <> g.owner_id and not sportmap.group_blocked(actor.id,gm.user_id)
    ) end)
  from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  join sportmap.cities city on city.id = c.city_id
  join sportmap.sports s on s.id = g.sport_id
  cross join (select auth.uid() as id) actor
  join sportmap.sport_group_members m on m.group_id = g.id and m.user_id = actor.id and m.approved
  where g.id = target_group and not sportmap.group_blocked(actor.id,g.owner_id)
$$;

create function public.sportmap_group_schedule_roles(country text)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select array(
    select g.id from sportmap.sport_groups g
    join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
    join sportmap.sport_group_members m on m.group_id = g.id and m.user_id = (select auth.uid()) and m.can_schedule
    where not sportmap.group_blocked(m.user_id,g.owner_id)
  )
$$;

create function public.sportmap_update_group_profile(country text, target_group uuid, bio text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if bio is null or char_length(btrim(bio)) > 240 or not sportmap.valid_game_description(btrim(bio)) then return 'invalid'; end if;
  update sportmap.sport_groups g set introduction = btrim(bio)
  from sportmap.group_catalog(country) c
  where g.id = target_group and g.owner_id = auth.uid() and c.venue_id = g.venue_id and c.sport_id = g.sport_id;
  return case when found then 'saved' else 'unavailable' end;
end $$;

create function public.sportmap_set_group_schedule_role(country text, target_group uuid, member_key uuid, can_manage boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or can_manage is null then return 'unavailable'; end if;
  perform from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  where g.id = target_group and g.owner_id = actor for update of g;
  if not found then return 'unavailable'; end if;
  update sportmap.sport_group_members m set can_schedule = can_manage
  where m.group_id = target_group and m.id = member_key and m.user_id <> actor and m.approved
    and (not can_manage or not sportmap.group_blocked(actor,m.user_id));
  return case when found then 'saved' else 'unavailable' end;
end $$;

create or replace function public.sportmap_manage_sport_group(country text, target_group uuid, operation text, item_key uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target sportmap.sport_groups%rowtype;
  zone_name text;
  today date;
begin
  if actor is null or operation is null then return 'unavailable'; end if;
  select g.* into target from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  where g.id = target_group for update of g;
  if not found then return 'unavailable'; end if;
  if operation = 'leave' and target.owner_id <> actor then
    delete from sportmap.sport_group_members where group_id = target.id and user_id = actor;
    return 'saved';
  end if;
  if target.owner_id <> actor and (
    operation not in ('generate','cancel_occurrence') or sportmap.group_blocked(actor,target.owner_id)
    or not exists (select from sportmap.sport_group_members m where m.group_id = target.id and m.user_id = actor and m.can_schedule)
  ) then return 'unavailable'; end if;
  case operation
    when 'approve' then
      update sportmap.sport_group_members m set approved = true where m.group_id = target.id
        and m.id = item_key and m.user_id <> actor and not sportmap.group_blocked(actor,m.user_id);
      if not found then return 'unavailable'; end if;
    when 'remove' then
      delete from sportmap.sport_group_members where group_id = target.id and id = item_key and user_id <> actor;
    when 'cancel_occurrence' then
      update sportmap.sport_group_occurrences set cancelled = true
      where group_id = target.id and id = item_key and starts_at > now();
      if not found then return 'unavailable'; end if;
      delete from sportmap.sport_group_rsvps where occurrence_id = item_key;
    when 'rotate' then
      update sportmap.sport_groups set join_code = gen_random_uuid(),
        team_code = case when kind = 'team' then gen_random_uuid() end where id = target.id;
    when 'generate' then
      select c.zone into zone_name from sportmap.group_catalog(country) c where c.venue_id = target.venue_id and c.sport_id = target.sport_id;
      if not found then return 'unavailable'; end if;
      today := (now() at time zone zone_name)::date;
      insert into sportmap.sport_group_occurrences(group_id,local_date,starts_at)
      select target.id, local_day, stamp
      from (
        select today + n as local_day, (today + n + target.local_time) at time zone zone_name as stamp
        from generate_series(0,28) days(n)
        where extract(isodow from today + n) = target.weekday
      ) upcoming
      where stamp > now() and (stamp at time zone zone_name) = local_day + target.local_time
      order by local_day limit 4 on conflict (group_id,local_date) do nothing;
    else return 'invalid';
  end case;
  return 'saved';
end $$;

revoke all on function public.sportmap_group_profile(text,uuid), public.sportmap_group_schedule_roles(text),
  public.sportmap_update_group_profile(text,uuid,text), public.sportmap_set_group_schedule_role(text,uuid,uuid,boolean)
  from public, anon, authenticated, service_role, sportmap_discovery_reader;
grant execute on function public.sportmap_group_profile(text,uuid), public.sportmap_group_schedule_roles(text),
  public.sportmap_update_group_profile(text,uuid,text), public.sportmap_set_group_schedule_role(text,uuid,uuid,boolean) to authenticated;
