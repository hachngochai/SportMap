alter table sportmap.countries add column sport_groups_enabled boolean not null default false;

create table sportmap.sport_groups (
  id uuid primary key,
  owner_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('regular', 'club', 'team')),
  name text not null check (char_length(name) between 2 and 48 and name !~ '[[:cntrl:]]' and sportmap.valid_game_description(name)),
  venue_id text not null,
  sport_id text not null,
  weekday integer not null check (weekday between 1 and 7),
  local_time time not null check (local_time < time '24:00'),
  capacity integer not null check (capacity between 2 and 50),
  source_intent uuid unique references sportmap.play_intents on delete set null,
  join_code uuid not null unique default gen_random_uuid(),
  team_code uuid unique check ((kind = 'team') = (team_code is not null)),
  foreign key (venue_id, sport_id) references sportmap.venue_sports (venue_id, sport_id)
);
create index sport_groups_owner_idx on sportmap.sport_groups (owner_id);

create table sportmap.sport_group_members (
  id uuid not null unique default gen_random_uuid(),
  group_id uuid not null references sportmap.sport_groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  alias text not null check (char_length(alias) between 2 and 32 and alias !~ '[[:cntrl:]]' and sportmap.valid_game_description(alias)),
  approved boolean not null default false,
  primary key (group_id, user_id)
);
create index sport_group_members_user_idx on sportmap.sport_group_members (user_id);

create table sportmap.sport_group_occurrences (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references sportmap.sport_groups on delete cascade,
  local_date date not null,
  starts_at timestamptz not null,
  cancelled boolean not null default false,
  unique (group_id, local_date),
  unique (id, group_id)
);

create table sportmap.sport_group_rsvps (
  occurrence_id uuid not null,
  group_id uuid not null,
  user_id uuid not null,
  primary key (occurrence_id, user_id),
  foreign key (occurrence_id, group_id) references sportmap.sport_group_occurrences (id, group_id) on delete cascade,
  foreign key (group_id, user_id) references sportmap.sport_group_members on delete cascade
);
create index sport_group_rsvps_member_idx on sportmap.sport_group_rsvps (group_id, user_id);

create table sportmap.sport_team_invites (
  id uuid primary key,
  sender_group uuid not null references sportmap.sport_groups on delete cascade,
  recipient_group uuid not null references sportmap.sport_groups on delete cascade,
  starts_at timestamptz not null,
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'cancelled')),
  check (sender_group <> recipient_group)
);
create index sport_team_invites_sender_idx on sportmap.sport_team_invites (sender_group, starts_at);
create index sport_team_invites_recipient_idx on sportmap.sport_team_invites (recipient_group, starts_at);

alter table sportmap.sport_groups enable row level security;
alter table sportmap.sport_group_members enable row level security;
alter table sportmap.sport_group_occurrences enable row level security;
alter table sportmap.sport_group_rsvps enable row level security;
alter table sportmap.sport_team_invites enable row level security;

create function sportmap.group_catalog(country text)
returns table (venue_id text, city_id text, sport_id text, zone text)
language sql stable set search_path = '' as $$
  select v.id, c.id, vs.sport_id, c.time_zone
  from sportmap.venues v join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code
  join sportmap.venue_sports vs on vs.venue_id = v.id
  where v.is_public and co.core_features_enabled and co.sport_groups_enabled and co.code = country
$$;

create function sportmap.group_blocked(actor uuid, other_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (select from sportmap.player_invites i where i.status = 'blocked' and (
    (i.sender_id = actor and i.recipient_id = other_user) or (i.sender_id = other_user and i.recipient_id = actor)
  ))
$$;

create function public.sportmap_create_sport_group(
  country text, request_id uuid, group_kind text, group_name text, venue text, sport text,
  day_of_week integer, start_time time, seats integer, from_intent uuid
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  existing sportmap.sport_groups%rowtype;
  city text;
begin
  if actor is null then return 'unavailable'; end if;
  select c.city_id into city from sportmap.group_catalog(country) c where c.venue_id = venue and c.sport_id = sport;
  if not found or request_id is null or group_kind is null or group_kind not in ('regular','club','team')
    or group_name is null or char_length(btrim(group_name)) not between 2 and 48
    or group_name ~ '[[:cntrl:]]' or not sportmap.valid_game_description(btrim(group_name))
    or day_of_week is null or day_of_week not between 1 and 7
    or start_time is null or start_time >= time '24:00' or seats is null or seats not between 2 and 50
    then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:group-owner:' || actor::text,0));
  select * into existing from sportmap.sport_groups where id = request_id;
  if found then return case when existing.owner_id = actor and existing.kind = group_kind
    and existing.name = btrim(group_name) and existing.venue_id = venue and existing.sport_id = sport
    and existing.weekday = day_of_week and existing.local_time = start_time and existing.capacity = seats
    and existing.source_intent is not distinct from from_intent then 'saved' else 'unavailable' end; end if;
  if from_intent is not null and not exists (select from sportmap.play_intents i
    where i.id = from_intent and i.host_id = actor and i.city_id = city and i.sport_id = sport
      and i.status = 'open' and i.expires_at > now()
      and ((i.purpose = 'regular' and group_kind in ('regular','club')) or (i.purpose = 'opponent' and group_kind = 'team'))
  ) then return 'unavailable'; end if;
  if (select count(*) from sportmap.sport_groups where owner_id = actor) >= 10 then return 'limited'; end if;
  insert into sportmap.sport_groups (id, owner_id, kind, name, venue_id, sport_id, weekday, local_time, capacity, source_intent, team_code)
  values (request_id, actor, group_kind, btrim(group_name), venue, sport, day_of_week, start_time, seats,
    from_intent, case when group_kind = 'team' then gen_random_uuid() end)
  on conflict do nothing;
  if not found then return 'unavailable'; end if;
  insert into sportmap.sport_group_members (group_id, user_id, alias, approved)
  values (request_id, actor, 'Chủ nhóm', true);
  return 'saved';
end $$;

create function public.sportmap_request_group_membership(country text, code uuid, nickname text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target sportmap.sport_groups%rowtype;
begin
  if actor is null or nickname is null or char_length(btrim(nickname)) not between 2 and 32
    or nickname ~ '[[:cntrl:]]' or not sportmap.valid_game_description(btrim(nickname)) then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:group-membership:' || actor::text,0));
  select g.* into target from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  where g.join_code = code for update of g;
  if not found or target.owner_id = actor or sportmap.group_blocked(actor, target.owner_id) then return 'unavailable'; end if;
  if exists (select from sportmap.sport_group_members where group_id = target.id and user_id = actor) then return 'saved'; end if;
  if (select count(*) from sportmap.sport_group_members where user_id = actor) >= 30
    or (select count(*) from sportmap.sport_group_members where group_id = target.id) >= 100
    then return 'limited'; end if;
  insert into sportmap.sport_group_members (group_id, user_id, alias) values (target.id, actor, btrim(nickname));
  return 'saved';
end $$;

create function public.sportmap_manage_sport_group(country text, target_group uuid, operation text, item_key uuid)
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
  if target.owner_id <> actor then return 'unavailable'; end if;
  case operation
    when 'approve' then
      update sportmap.sport_group_members m set approved = true where m.group_id = target.id
        and m.id = item_key and m.user_id <> actor and not sportmap.group_blocked(actor, m.user_id);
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
      insert into sportmap.sport_group_occurrences (group_id, local_date, starts_at)
      select target.id, local_day, stamp
      from (
        select today + n as local_day, (today + n + target.local_time) at time zone zone_name as stamp
        from generate_series(0, 28) as days(n)
        where extract(isodow from today + n) = target.weekday
      ) upcoming
      where stamp > now() and (stamp at time zone zone_name) = local_day + target.local_time
      order by local_day limit 4
      on conflict (group_id, local_date) do nothing;
    else return 'invalid';
  end case;
  return 'saved';
end $$;

create function public.sportmap_set_group_rsvp(country text, occurrence uuid, attending boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target sportmap.sport_groups%rowtype;
begin
  if actor is null or attending is null then return 'unavailable'; end if;
  select g.* into target from sportmap.sport_group_occurrences o join sportmap.sport_groups g on g.id = o.group_id
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  where o.id = occurrence and o.starts_at > now() for update of g;
  if not found then return 'unavailable'; end if;
  if exists (select from sportmap.sport_group_occurrences where id = occurrence and cancelled) then return 'unavailable'; end if;
  if not exists (select from sportmap.sport_group_members where group_id = target.id and user_id = actor and approved)
    then return 'unavailable'; end if;
  if not attending then
    delete from sportmap.sport_group_rsvps where occurrence_id = occurrence and user_id = actor;
    return 'saved';
  end if;
  if sportmap.group_blocked(actor, target.owner_id) then return 'unavailable'; end if;
  if exists (select from sportmap.sport_group_rsvps where occurrence_id = occurrence and user_id = actor) then return 'saved'; end if;
  if (select count(*) from sportmap.sport_group_rsvps where occurrence_id = occurrence) >= target.capacity then return 'full'; end if;
  insert into sportmap.sport_group_rsvps (occurrence_id, group_id, user_id) values (occurrence, target.id, actor);
  return 'saved';
end $$;

create function public.sportmap_send_team_invite(country text, request_id uuid, from_team uuid, code uuid, local_start timestamp)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  sender sportmap.sport_groups%rowtype;
  recipient sportmap.sport_groups%rowtype;
  sender_city text;
  zone_name text;
  starts timestamptz;
begin
  if actor is null or request_id is null or local_start is null or not isfinite(local_start) then return 'invalid'; end if;
  -- Serialize code rotation and both directions of the same pairing in the same lock order.
  perform from sportmap.sport_groups g where g.id = from_team or g.team_code = code order by g.id for update;
  select g.* into sender from sportmap.sport_groups g where g.id = from_team and g.owner_id = actor and g.kind = 'team';
  if not found then return 'unavailable'; end if;
  select c.city_id, c.zone into sender_city, zone_name from sportmap.group_catalog(country) c
    where c.venue_id = sender.venue_id and c.sport_id = sender.sport_id;
  if not found then return 'unavailable'; end if;
  select g.* into recipient from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  where g.team_code = code and g.kind = 'team' and g.owner_id <> actor
    and g.sport_id = sender.sport_id and c.city_id = sender_city;
  if not found or sportmap.group_blocked(actor, recipient.owner_id) then return 'unavailable'; end if;
  starts := local_start at time zone zone_name;
  if starts <= now() or starts > now() + interval '30 days'
    or (starts at time zone zone_name) <> local_start then return 'invalid'; end if;
  if exists (select from sportmap.sport_team_invites i where i.id = request_id and i.sender_group = sender.id
    and i.recipient_group = recipient.id and i.starts_at = starts) then return 'saved'; end if;
  if exists (select from sportmap.sport_team_invites i where i.starts_at = starts and i.status in ('pending','accepted')
    and ((i.sender_group = sender.id and i.recipient_group = recipient.id)
      or (i.sender_group = recipient.id and i.recipient_group = sender.id))) then return 'unavailable'; end if;
  if (select count(*) from sportmap.sport_team_invites where sender_group = sender.id and created_at > now() - interval '1 day') >= 10
    or (select count(*) from sportmap.sport_team_invites where sender_group = sender.id
      and starts_at > now() and status in ('pending','accepted')) >= 20
    or (select count(*) from sportmap.sport_team_invites where recipient_group = recipient.id
      and starts_at > now() and status in ('pending','accepted')) >= 20 then return 'limited'; end if;
  insert into sportmap.sport_team_invites (id, sender_group, recipient_group, starts_at)
  values (request_id, sender.id, recipient.id, starts) on conflict do nothing;
  return case when found then 'saved' else 'unavailable' end;
end $$;

create function public.sportmap_answer_team_invite(country text, invite uuid, answer text)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then return 'unavailable'; end if;
  update sportmap.sport_team_invites i set status = answer
  from sportmap.sport_groups s, sportmap.sport_groups r, sportmap.group_catalog(country) sc, sportmap.group_catalog(country) rc
  where i.id = invite and i.starts_at > now()
    and s.id = i.sender_group and r.id = i.recipient_group
    and sc.venue_id = s.venue_id and sc.sport_id = s.sport_id and rc.venue_id = r.venue_id and rc.sport_id = r.sport_id
    and (
      (i.status in ('pending', answer)
        and ((actor = r.owner_id and answer in ('accepted','declined')) or (actor = s.owner_id and answer = 'withdrawn')))
      or (i.status in ('accepted','cancelled') and answer = 'cancelled' and actor in (s.owner_id, r.owner_id))
    )
    and (answer <> 'accepted' or not sportmap.group_blocked(s.owner_id, r.owner_id));
  return case when found then 'saved' else 'unavailable' end;
end $$;

create function public.sportmap_my_sport_groups(country text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as actor), visible as (
    select g.*, c.zone, v.name as venue_name, s.name_vi as sport_name, g.owner_id = viewer.actor as mine, m.approved, viewer.actor,
      (g.owner_id = viewer.actor or (m.approved and not sportmap.group_blocked(viewer.actor, g.owner_id))) as can_see_schedule
    from sportmap.sport_groups g cross join viewer
    join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
    join sportmap.venues v on v.id = g.venue_id join sportmap.sports s on s.id = g.sport_id
    left join sportmap.sport_group_members m on m.group_id = g.id and m.user_id = viewer.actor
    where viewer.actor = g.owner_id or m.user_id is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name, 'kind', g.kind, 'mine', g.mine, 'approved', coalesce(g.approved, false),
    'venue', case when g.can_see_schedule then g.venue_name end, 'sport', g.sport_name, 'zone', g.zone,
    'weekday', case when g.can_see_schedule then g.weekday end,
    'time', case when g.can_see_schedule then to_char(g.local_time, 'HH24:MI') end,
    'capacity', case when g.can_see_schedule then g.capacity end,
    'joinCode', case when g.mine then g.join_code end, 'teamCode', case when g.mine then g.team_code end,
    'members', case when g.mine then (select jsonb_agg(jsonb_build_object('id', m.id, 'alias', m.alias, 'approved', m.approved)
      order by m.approved, m.alias, m.id) from sportmap.sport_group_members m where m.group_id = g.id and m.user_id <> g.owner_id) end,
    'occurrences', case when g.can_see_schedule then (
      select jsonb_agg(jsonb_build_object('id', o.id, 'startsAt', o.starts_at, 'cancelled', o.cancelled,
        'count', (select count(*) from sportmap.sport_group_rsvps r where r.occurrence_id = o.id),
        'mine', exists (select from sportmap.sport_group_rsvps r where r.occurrence_id = o.id and r.user_id = g.actor))
        order by o.starts_at)
      from sportmap.sport_group_occurrences o where o.group_id = g.id and o.starts_at > now()) end,
    'teamInvites', case when g.mine and g.kind = 'team' then (
      select jsonb_agg(to_jsonb(i) order by i."startsAt", i.id) from (
        select ti.id, ti.starts_at as "startsAt", ti.status, other.name, ti.recipient_group = g.id as incoming
        from sportmap.sport_team_invites ti join sportmap.sport_groups other on
          other.id = case when ti.sender_group = g.id then ti.recipient_group else ti.sender_group end
        join sportmap.group_catalog(country) c on c.venue_id = other.venue_id and c.sport_id = other.sport_id
        where (ti.sender_group = g.id or ti.recipient_group = g.id) and ti.starts_at > now()
          and not sportmap.group_blocked(g.actor, other.owner_id)
        order by ti.starts_at, ti.id limit 60
      ) i) end
  ) order by g.mine desc, g.name, g.id), '[]'::jsonb) from visible g
$$;

revoke all on function sportmap.group_catalog(text), sportmap.group_blocked(uuid,uuid) from public, anon, authenticated;
revoke all on function public.sportmap_create_sport_group(text,uuid,text,text,text,text,integer,time,integer,uuid),
  public.sportmap_request_group_membership(text,uuid,text), public.sportmap_manage_sport_group(text,uuid,text,uuid),
  public.sportmap_set_group_rsvp(text,uuid,boolean), public.sportmap_send_team_invite(text,uuid,uuid,uuid,timestamp),
  public.sportmap_answer_team_invite(text,uuid,text), public.sportmap_my_sport_groups(text) from public, anon, authenticated;
grant execute on function public.sportmap_create_sport_group(text,uuid,text,text,text,text,integer,time,integer,uuid),
  public.sportmap_request_group_membership(text,uuid,text), public.sportmap_manage_sport_group(text,uuid,text,uuid),
  public.sportmap_set_group_rsvp(text,uuid,boolean), public.sportmap_send_team_invite(text,uuid,uuid,uuid,timestamp),
  public.sportmap_answer_team_invite(text,uuid,text), public.sportmap_my_sport_groups(text) to authenticated;
