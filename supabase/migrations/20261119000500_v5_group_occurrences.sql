-- An occurrence stays private until its owner explicitly opens visitor places.
-- For a published occurrence the game owns capacity and participation. The
-- calendar date remains the recurrence key, even if the game moves or is cancelled.
alter table sportmap.sport_group_occurrences add column game_id text unique references sportmap.games on delete restrict;
alter table sportmap.participations add column group_occurrence_id uuid references sportmap.sport_group_occurrences on delete set null;
create index participation_group_occurrence_idx on sportmap.participations(group_occurrence_id,player_id)
where group_occurrence_id is not null;

create function public.sportmap_publish_group_occurrence(country text, occurrence uuid) returns text
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  target sportmap.sport_groups%rowtype;
  event sportmap.sport_group_occurrences%rowtype;
  kind sportmap.sports%rowtype;
  new_game text := 'group-game-'||occurrence::text;
  occupied integer;
  plays boolean;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1
  then return 'unavailable'; end if;

  select g.* into target from sportmap.sport_group_occurrences o
  join sportmap.sport_groups g on g.id=o.group_id
  join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  join sportmap.countries co on co.code=country and co.game_creation_enabled
  where o.id=occurrence and g.owner_id=actor for update of g;
  if not found then return 'unavailable'; end if;
  select * into event from sportmap.sport_group_occurrences o where o.id=occurrence for update;
  if event.game_id is not null then return 'saved'; end if;
  if event.cancelled or event.starts_at<=now() or event.starts_at>now()+interval '30 days' then return 'unavailable'; end if;

  -- Use the existing creation lock and upper bound for one account's public sessions.
  perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:'||actor,0));
  if (select count(*) from sportmap.games g where g.host_user_id=actor and g.status='open' and g.starts_at>now())>=20
  then return 'limited'; end if;
  select count(*)::int, coalesce(bool_or(r.user_id=actor),false)
    into occupied,plays from sportmap.sport_group_rsvps r where r.occurrence_id=occurrence;
  if occupied>target.capacity then return 'full'; end if;
  select * into kind from sportmap.sports where id=target.sport_id;

  insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values(new_game,target.sport_id,target.venue_id,'Buổi nhóm · '||kind.name_vi,'Group session · '||kind.name_en,
      event.starts_at,target.capacity-occupied,'all',0,'open',actor);
  insert into sportmap.session_capacity(game_id,participant_limit,simultaneous,host_plays,creation_fingerprint)
    values(new_game,target.capacity,target.capacity,plays,sha256(convert_to('group:'||occurrence::text,'UTF8')));
  insert into sportmap.participations(game_id,player_id,status,group_occurrence_id)
    select new_game,r.user_id,'confirmed',occurrence from sportmap.sport_group_rsvps r
    where r.occurrence_id=occurrence and r.user_id<>actor;
  delete from sportmap.sport_group_rsvps where occurrence_id=occurrence;
  update sportmap.sport_group_occurrences set game_id=new_game where id=occurrence;
  return 'saved';
end
$$;

-- Reuse the same RSVP entry point for private V4 occurrences. The linked path
-- uses the current game revision and locks the game before spending a seat.
create function public.sportmap_set_group_rsvp_v2(country text, occurrence uuid, attending boolean, expected_revision integer)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  target sportmap.sport_groups%rowtype;
  event sportmap.sport_group_occurrences%rowtype;
  game sportmap.games%rowtype;
  previous sportmap.participations%rowtype;
  plays boolean;
  open_count integer;
begin
  if not public.sportmap_account_access() or attending is null then return 'unavailable'; end if;
  select g.* into target from sportmap.sport_group_occurrences o
  join sportmap.sport_groups g on g.id=o.group_id
  join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  where o.id=occurrence for update of g;
  if not found then return 'unavailable'; end if;
  select * into event from sportmap.sport_group_occurrences o where o.id=occurrence;
  if event.game_id is null then return public.sportmap_set_group_rsvp(country,occurrence,attending); end if;
  if event.cancelled or sportmap.group_blocked(actor,target.owner_id) or not exists (
    select from sportmap.sport_group_members m where m.group_id=target.id and m.user_id=actor and m.approved
  ) then return 'unavailable'; end if;

  select * into game from sportmap.games where id=event.game_id for update;
  if not found or game.status<>'open' or game.starts_at<=clock_timestamp() or game.host_user_id is null
    or not exists(select from sportmap.venues v where v.id=game.venue_id and v.is_public)
  then return 'unavailable'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  if actor=game.host_user_id then
    if attending then
      perform sportmap.advance_waitlist(game.id);
      select open_slots into game.open_slots from sportmap.games where id=game.id;
    end if;
    select s.host_plays into plays from sportmap.session_capacity s where s.game_id=game.id;
    if plays=attending then return 'saved'; end if;
    if attending and game.open_slots<=0 then return 'full'; end if;
    update sportmap.session_capacity set host_plays=attending where game_id=game.id;
    update sportmap.games set open_slots=open_slots+case when attending then -1 else 1 end where id=game.id;
    if not attending then perform sportmap.advance_waitlist(game.id); end if;
    return 'saved';
  end if;

  select * into previous from sportmap.participations p where p.game_id=game.id and p.player_id=actor;
  if not attending then
    if previous.status is null or previous.status in ('withdrawn','rejected','expired') then return 'saved'; end if;
    return case public.sportmap_withdraw_slot(game.id,expected_revision)
      when 'withdrawn' then 'saved' else 'unavailable' end;
  end if;
  if previous.status='confirmed' then return 'saved'; end if;
  if previous.status='needs_reconfirmation' then
    return case public.sportmap_reconfirm_slot(game.id,expected_revision)
      when 'confirmed' then 'saved' else 'unavailable' end;
  end if;
  if previous.status='offered' then
    return case public.sportmap_claim_waitlist(game.id,expected_revision)
      when 'confirmed' then 'saved' else 'unavailable' end;
  end if;
  if previous.status='rejected' or exists (
      select from sportmap.game_pair_requests r where r.game_id=game.id and actor in (r.inviter_id,r.partner_id)
      and r.status in ('invited','pending','queued','offered') and r.expires_at>clock_timestamp()
  ) then return 'unavailable'; end if;

  perform sportmap.advance_waitlist(game.id);
  if exists(select from sportmap.participations p where p.game_id=game.id and p.player_id=actor and p.status='offered') then
    return case public.sportmap_claim_waitlist(game.id,expected_revision)
      when 'confirmed' then 'saved' else 'unavailable' end;
  end if;
  select open_slots into open_count from sportmap.games where id=game.id;
  if open_count<=0 then return 'full'; end if;
  insert into sportmap.participations(game_id,player_id,status,group_occurrence_id)
    values(game.id,actor,'confirmed',occurrence)
    on conflict(game_id,player_id) do update set status='confirmed',offer_expires_at=null,
      group_occurrence_id=excluded.group_occurrence_id;
  update sportmap.games set open_slots=open_slots-1 where id=game.id;
  return 'saved';
end
$$;
revoke all on function public.sportmap_publish_group_occurrence(text,uuid),
  public.sportmap_set_group_rsvp_v2(text,uuid,boolean,integer) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_publish_group_occurrence(text,uuid),
  public.sportmap_set_group_rsvp_v2(text,uuid,boolean,integer) to authenticated;

create function sportmap.group_occurrence_cancel_game() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.game_id is not null then
    update sportmap.games set status='cancelled',cancellation_reason='other'
    where id=old.game_id and status in ('open','closed') and starts_at>now();
  end if;
  return old;
end
$$;
create trigger group_cancel_published_occurrence after update of cancelled on sportmap.sport_group_occurrences
for each row when (new.cancelled and not old.cancelled) execute function sportmap.group_occurrence_cancel_game();
create trigger group_delete_published_occurrence before delete on sportmap.sport_group_occurrences
for each row execute function sportmap.group_occurrence_cancel_game();

create function sportmap.release_group_member_seats() returns trigger
language plpgsql security definer set search_path='' as $$
declare target text;
begin
  for target in select g.id from sportmap.sport_group_occurrences o
    join sportmap.games g on g.id=o.game_id and g.status='open' and g.starts_at>now()
    join sportmap.participations p on p.game_id=g.id and p.group_occurrence_id=o.id
      and p.player_id=old.user_id and p.status in ('confirmed','needs_reconfirmation','offered')
    where o.group_id=old.group_id order by g.id for update of g
  loop
    update sportmap.participations set status='withdrawn',offer_expires_at=null
      where game_id=target and player_id=old.user_id;
    perform sportmap.advance_waitlist(target);
  end loop;
  return null;
end
$$;
create trigger group_member_release_seats after delete on sportmap.sport_group_members
for each row execute function sportmap.release_group_member_seats();
revoke all on function sportmap.group_occurrence_cancel_game(),sportmap.release_group_member_seats()
from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.group_occurrences_summary(target_group uuid, viewer uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_agg(jsonb_build_object(
    'id',o.id,'startsAt',coalesce(g.starts_at,o.starts_at),'cancelled',o.cancelled or coalesce(g.status='cancelled',false),
    'count',case when g.id is not null then u.held_allocations+c.host_plays::int
      else (select count(*) from sportmap.sport_group_rsvps r where r.occurrence_id=o.id) end,
    'capacity',c.participant_limit,'revision',g.schedule_revision,'gameId',g.id,
    'needsReconfirmation',p.status='needs_reconfirmation',
    'mine',case when g.id is not null then
      case when g.host_user_id=viewer then c.host_plays else coalesce(p.status='confirmed',false) end
      else exists(select from sportmap.sport_group_rsvps r where r.occurrence_id=o.id and r.user_id=viewer) end
  ) order by coalesce(g.starts_at,o.starts_at),o.id)
  from sportmap.sport_group_occurrences o left join sportmap.games g on g.id=o.game_id
  left join sportmap.session_capacity c on c.game_id=g.id
  left join lateral sportmap.session_slot_usage(g.id) u on g.id is not null
  left join sportmap.participations p on p.game_id=g.id and p.player_id=viewer
  where o.group_id=target_group and coalesce(g.starts_at,o.starts_at)>now()
$$;
revoke all on function sportmap.group_occurrences_summary(uuid,uuid) from public, anon, authenticated, sportmap_discovery_reader;

CREATE OR REPLACE FUNCTION public.sportmap_set_group_rsvp(country text, occurrence uuid, attending boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid();
  target sportmap.sport_groups%rowtype;
begin
  if actor is null or attending is null then return 'unavailable'; end if;
  select g.* into target from sportmap.sport_group_occurrences o join sportmap.sport_groups g on g.id = o.group_id
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  where o.id = occurrence and o.game_id is null and o.starts_at > now() for update of g;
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
end $function$;

CREATE OR REPLACE FUNCTION public.sportmap_manage_sport_group(country text, target_group uuid, operation text, item_key uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      where group_id = target.id and id = item_key
      and coalesce((select g.starts_at from sportmap.games g where g.id=sport_group_occurrences.game_id),starts_at)>now();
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
end $function$;

CREATE OR REPLACE FUNCTION public.sportmap_my_sport_groups(country text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'occurrences', case when g.can_see_schedule then sportmap.group_occurrences_summary(g.id,g.actor) end,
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
$function$;
notify pgrst, 'reload schema';
