alter table sportmap.countries add column reschedule_enabled boolean not null default false;

alter table sportmap.games add column schedule_revision integer not null default 0 check (schedule_revision >= 0);

alter table sportmap.participations
  drop constraint participations_status_check,
  add constraint participations_status_check check (
    status in ('pending', 'confirmed', 'rejected', 'withdrawn', 'waitlisted', 'offered',
      'expired', 'schedule_changed', 'needs_reconfirmation')
    and (status in ('offered', 'needs_reconfirmation')) = (offer_expires_at is not null)
  );

create index participations_reconfirmation_expiry_idx on sportmap.participations (game_id, offer_expires_at)
  where status = 'needs_reconfirmation';

create table sportmap.game_schedule_history (
  game_id text not null references sportmap.games on delete cascade,
  revision integer not null,
  venue_id text not null references sportmap.venues,
  starts_at timestamptz not null,
  fee_minor integer not null,
  replaced_at timestamptz not null,
  primary key (game_id, revision)
);
alter table sportmap.game_schedule_history enable row level security;

create function public.sportmap_editable_game(target_game_id text)
returns table (title text, venue_id text, country_code text, currency text, local_start text, fee_minor integer, schedule_revision integer)
language sql stable security definer set search_path = ''
as $$
  select g.title_vi, v.id, c.country_code, c.currency,
    to_char(g.starts_at at time zone c.time_zone, 'YYYY-MM-DD"T"HH24:MI'), g.fee_minor, g.schedule_revision
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  where g.id = target_game_id and g.host_user_id = (select auth.uid()) and country.reschedule_enabled
    and g.status = 'open' and g.starts_at > now()
$$;

create function public.sportmap_reschedule_game(
  target_game_id text, expected_revision integer, target_venue_id text,
  local_start timestamp without time zone, fee integer
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  venue_zone text;
  starts timestamptz;
  changed_at timestamptz;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;

  changed_at := clock_timestamp();
  if game.status <> 'open' or game.starts_at <= changed_at then return 'unavailable'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  if fee is null or fee not between 0 and 10000000 or local_start is null
    or not isfinite(local_start)
    or local_start < (changed_at at time zone 'UTC') - interval '2 days'
    or local_start > (changed_at at time zone 'UTC') + interval '32 days'
  then return 'invalid'; end if;

  select destination_city.time_zone into venue_zone
  from sportmap.venues original
  join sportmap.cities original_city on original_city.id = original.city_id
  join sportmap.countries country on country.code = original_city.country_code
  join sportmap.venues destination on destination.id = target_venue_id and destination.is_public
  join sportmap.cities destination_city on destination_city.id = destination.city_id
    and destination_city.country_code = country.code and destination_city.currency = original_city.currency
  where original.id = game.venue_id and country.reschedule_enabled;
  if not found then return 'invalid'; end if;

  starts := local_start at time zone venue_zone;
  if starts <= changed_at or starts > changed_at + interval '720 hours'
    or (starts at time zone venue_zone) <> local_start
  then return 'invalid'; end if;
  if game.venue_id = target_venue_id and game.fee_minor = fee
    and date_trunc('minute', game.starts_at) = starts then return 'unchanged'; end if;

  insert into sportmap.game_schedule_history (game_id, revision, venue_id, starts_at, fee_minor, replaced_at)
    values (game.id, game.schedule_revision, game.venue_id, game.starts_at, game.fee_minor, changed_at);

  update sportmap.games set venue_id = target_venue_id, starts_at = starts,
    fee_minor = fee, schedule_revision = schedule_revision + 1
    where id = game.id;

  update sportmap.participations
  set status = case when status in ('confirmed', 'needs_reconfirmation')
                    then 'needs_reconfirmation' else 'schedule_changed' end,
      offer_expires_at = case when status in ('confirmed', 'needs_reconfirmation')
                         then least(starts, changed_at + interval '24 hours') end
  where game_id = game.id and status in ('confirmed', 'needs_reconfirmation', 'pending', 'waitlisted', 'offered');
  return 'rescheduled';
end
$$;

create function public.sportmap_reconfirm_slot(target_game_id text, expected_revision integer)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  entry sportmap.participations%rowtype;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.status <> 'open' or game.host_user_id is null or game.starts_at <= clock_timestamp()
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  perform sportmap.advance_waitlist(target_game_id);
  select * into entry from sportmap.participations where game_id = target_game_id and player_id = actor for update;
  if not found then return 'unavailable'; end if;
  if entry.status in ('confirmed', 'expired') then return entry.status; end if;
  if entry.status <> 'needs_reconfirmation' then return 'unavailable'; end if;
  if entry.offer_expires_at <= clock_timestamp() then
    perform sportmap.advance_waitlist(target_game_id);
    return 'expired';
  end if;

  update sportmap.participations set status = 'confirmed', offer_expires_at = null
  where game_id = target_game_id and player_id = actor;
  return 'confirmed';
end
$$;

revoke all on function public.sportmap_editable_game(text) from public, anon, authenticated;
revoke all on function public.sportmap_reschedule_game(text, integer, text, timestamp, integer) from public, anon, authenticated;
revoke all on function public.sportmap_reconfirm_slot(text, integer) from public, anon, authenticated;
grant execute on function public.sportmap_editable_game(text) to authenticated;
grant execute on function public.sportmap_reschedule_game(text, integer, text, timestamp, integer) to authenticated;
grant execute on function public.sportmap_reconfirm_slot(text, integer) to authenticated;

drop function public.sportmap_withdraw_slot(text);
drop function public.sportmap_request_slot(text);
drop function public.sportmap_claim_waitlist(text);
drop function public.sportmap_decide_slot(text, uuid, boolean);
drop function sportmap.public_game(text);
drop function public.sportmap_my_slots();
drop function public.sportmap_host_queue();
drop function public.sportmap_hosted_games();

create or replace function sportmap.release_confirmed_slot()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.status in ('confirmed', 'offered', 'needs_reconfirmation')
    and (tg_op = 'DELETE' or new.status not in ('confirmed', 'offered', 'needs_reconfirmation')) then
    update sportmap.games set open_slots = open_slots + 1 where id = old.game_id;
  end if;
  return null;
end;
$$;

create or replace function sportmap.advance_waitlist(target_game_id text)
returns void
language plpgsql set search_path = ''
as $$
declare
  game sportmap.games%rowtype;
  next_player uuid;
  current_time_at_lock timestamptz;
begin
  select * into game from sportmap.games where id = target_game_id for update;
  if not found then return; end if;
  current_time_at_lock := clock_timestamp();

  update sportmap.participations
  set status = 'expired', offer_expires_at = null
  where game_id = target_game_id and status in ('offered', 'needs_reconfirmation')
    and (offer_expires_at <= current_time_at_lock or game.status = 'cancelled');
  if found then
    select open_slots into game.open_slots from sportmap.games where id = target_game_id;
  end if;
  if game.status <> 'open' or game.starts_at <= current_time_at_lock
    or game.open_slots = 0 or sportmap.waitlist_enabled(game.venue_id) is not true
    or exists (select from sportmap.participations where game_id = target_game_id and status = 'offered')
  then return; end if;

  select player_id into next_player
  from sportmap.participations
  where game_id = target_game_id and status = 'waitlisted'
  order by requested_at, player_id
  limit 1 for update skip locked;
  if not found then return; end if;

  update sportmap.participations
  set status = 'offered', offer_expires_at = least(game.starts_at, current_time_at_lock + interval '15 minutes')
  where game_id = target_game_id and player_id = next_player;
  update sportmap.games set open_slots = open_slots - 1 where id = target_game_id;
end
$$;

create or replace function sportmap.sweep_waitlists()
returns void
language plpgsql set search_path = ''
as $$
declare
  target text;
begin
  for target in
    select g.id
    from sportmap.games g
    where exists (
      select from sportmap.participations p
      where p.game_id = g.id and p.status in ('offered', 'needs_reconfirmation')
        and (p.offer_expires_at <= now() or g.status = 'cancelled')
    ) or (
      g.status = 'open' and g.starts_at > now() and g.open_slots > 0
      and sportmap.waitlist_enabled(g.venue_id) is true
      and exists (select from sportmap.participations p where p.game_id = g.id and p.status = 'waitlisted')
      and not exists (select from sportmap.participations p where p.game_id = g.id and p.status = 'offered')
    )
    order by g.starts_at, g.id
    limit 100 for update of g skip locked
  loop
    perform sportmap.advance_waitlist(target);
  end loop;
end
$$;

create function public.sportmap_request_slot(target_game_id text, expected_revision integer default 0)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  current_status text;
  new_status text;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is null or game.host_user_id = actor or game.status = 'cancelled'
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;

  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  perform sportmap.advance_waitlist(target_game_id);
  select status into current_status from sportmap.participations where game_id = target_game_id and player_id = actor;
  if current_status in ('pending', 'confirmed', 'rejected', 'needs_reconfirmation') then return current_status; end if;
  if game.status <> 'open' or game.starts_at <= clock_timestamp() then return 'unavailable'; end if;
  if current_status in ('waitlisted', 'offered') then return current_status; end if;

  select open_slots into game.open_slots from sportmap.games where id = target_game_id;
  new_status := 'pending';
  if game.open_slots = 0 or exists (
    select from sportmap.participations where game_id = target_game_id and status = 'waitlisted'
  ) then
    if sportmap.waitlist_enabled(game.venue_id) is not true then
      if game.open_slots = 0 then return 'unavailable'; end if;
    else
      new_status := 'waitlisted';
    end if;
  end if;

  insert into sportmap.participations (game_id, player_id, status, requested_at)
    values (target_game_id, actor, new_status, clock_timestamp())
    on conflict (game_id, player_id) do update set status = excluded.status, requested_at = excluded.requested_at;
  return new_status;
end
$$;

create function public.sportmap_claim_waitlist(target_game_id text, expected_revision integer default 0)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  entry sportmap.participations%rowtype;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.status <> 'open' or game.host_user_id is null
    or game.starts_at <= clock_timestamp()
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;

  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  perform sportmap.advance_waitlist(target_game_id);
  select * into entry from sportmap.participations where game_id = target_game_id and player_id = actor for update;
  if not found then return 'unavailable'; end if;
  if entry.status in ('confirmed', 'expired') then return entry.status; end if;
  if entry.status <> 'offered' then return 'unavailable'; end if;
  if entry.offer_expires_at <= clock_timestamp() then
    perform sportmap.advance_waitlist(target_game_id);
    return 'expired';
  end if;

  update sportmap.participations set status = 'confirmed', offer_expires_at = null
  where game_id = target_game_id and player_id = actor;
  perform sportmap.advance_waitlist(target_game_id);
  return 'confirmed';
end
$$;

create function public.sportmap_decide_slot(target_game_id text, target_player_id uuid, approve boolean, expected_revision integer default 0)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  current_status text;
begin
  if actor is null or approve is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;

  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  select status into current_status from sportmap.participations
    where game_id = target_game_id and player_id = target_player_id for update;
  if not found then return 'unavailable'; end if;
  if current_status <> 'pending' then return current_status; end if;
  if game.status <> 'open' or game.starts_at <= now()
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;

  if approve then
    perform sportmap.advance_waitlist(target_game_id);
    select open_slots into game.open_slots from sportmap.games where id = target_game_id;
    if game.open_slots = 0 or (sportmap.waitlist_enabled(game.venue_id) is true and exists (
      select from sportmap.participations where game_id = target_game_id and status = 'waitlisted'
    )) then return 'full'; end if;
    update sportmap.games set open_slots = open_slots - 1 where id = target_game_id;
  end if;

  update sportmap.participations set status = case when approve then 'confirmed' else 'rejected' end
    where game_id = target_game_id and player_id = target_player_id
    returning status into current_status;
  return current_status;
end;
$$;

create function sportmap.public_game(target_game_id text)
returns table (
  title text, venue text, city text, time_zone text, currency text, starts_at timestamptz,
  open_slots integer, level text, fee_minor integer, state text,
  accepts_requests boolean, cancellation_reason text, schedule_revision integer
)
language sql stable security definer set search_path = ''
as $$
  select g.title_vi, v.name, c.name_vi, c.time_zone, c.currency, g.starts_at,
    case when g.status = 'open' and g.starts_at > now() then g.open_slots else 0 end,
    g.level, g.fee_minor,
    case
      when g.status = 'cancelled' then 'cancelled'
      when g.starts_at <= now() then 'started'
      when g.status = 'closed' then 'closed'
      when g.open_slots = 0 then 'full'
      else 'open'
    end,
    g.accepts_requests and (g.open_slots > 0 or sportmap.waitlist_enabled(g.venue_id) is true), g.cancellation_reason, g.schedule_revision
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where g.id = target_game_id and g.status in ('open', 'closed', 'cancelled') and v.is_public
$$;

create function public.sportmap_my_slots()
returns table (game_id text, title text, starts_at timestamptz, status text, schedule_revision integer, venue text, time_zone text, currency text, fee_minor integer, reconfirm_by timestamptz)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at,
    case
      when g.status = 'cancelled' and p.status in ('pending', 'confirmed', 'waitlisted', 'offered', 'expired', 'needs_reconfirmation', 'schedule_changed') then 'cancelled'
      when p.status = 'waitlisted' and g.starts_at <= now() then 'expired'
      when p.status in ('offered', 'needs_reconfirmation') and p.offer_expires_at <= now() then 'expired'
      else p.status
    end, g.schedule_revision, case when v.is_public then v.name end, c.time_zone, c.currency, g.fee_minor,
    case when p.status = 'needs_reconfirmation' then p.offer_expires_at end
  from sportmap.participations p join sportmap.games g on g.id = p.game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where p.player_id = (select auth.uid())
  order by (g.starts_at > now() and p.status in ('offered', 'waitlisted', 'confirmed', 'pending', 'needs_reconfirmation', 'schedule_changed')) desc, g.starts_at desc, g.id
  limit 50
$$;

create function public.sportmap_host_queue()
returns table (game_id text, title text, starts_at timestamptz, player_id uuid, status text, schedule_revision integer)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at, p.player_id, p.status, g.schedule_revision
  from sportmap.games g join sportmap.participations p on p.game_id = g.id
  where g.host_user_id = (select auth.uid()) and g.starts_at > now() and g.status = 'open'
  order by (p.status <> 'pending'), g.starts_at, p.requested_at, p.player_id
  limit 100
$$;

create function public.sportmap_hosted_games()
returns table (
  game_id text, title text, starts_at timestamptz, time_zone text,
  open_slots integer, state text, is_public boolean, can_edit boolean
)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at, c.time_zone,
    case when g.status = 'open' and g.starts_at > now() then g.open_slots else 0 end,
    case
      when g.status = 'cancelled' then 'cancelled'
      when g.starts_at <= now() then 'started'
      when g.status = 'closed' then 'closed'
      when g.open_slots = 0 then 'full'
      else 'open'
    end,
    v.is_public, country.reschedule_enabled and g.status = 'open' and g.starts_at > now()
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  where g.host_user_id = (select auth.uid()) and g.status in ('open', 'closed', 'cancelled')
  order by (g.status in ('open', 'closed') and g.starts_at > now()) desc, g.starts_at desc, g.id
  limit 50
$$;

revoke all on function public.sportmap_request_slot(text, integer) from public, anon, authenticated;
grant execute on function public.sportmap_request_slot(text, integer) to authenticated;
revoke all on function public.sportmap_claim_waitlist(text, integer) from public, anon, authenticated;
grant execute on function public.sportmap_claim_waitlist(text, integer) to authenticated;
revoke all on function public.sportmap_decide_slot(text, uuid, boolean, integer) from public, anon, authenticated;
grant execute on function public.sportmap_decide_slot(text, uuid, boolean, integer) to authenticated;
revoke all on function sportmap.public_game(text) from public, anon, authenticated;
grant execute on function sportmap.public_game(text) to sportmap_discovery_reader;
revoke all on function public.sportmap_my_slots() from public, anon, authenticated;
grant execute on function public.sportmap_my_slots() to authenticated;
revoke all on function public.sportmap_host_queue() from public, anon, authenticated;
grant execute on function public.sportmap_host_queue() to authenticated;
revoke all on function public.sportmap_hosted_games() from public, anon, authenticated;
grant execute on function public.sportmap_hosted_games() to authenticated;

create function public.sportmap_withdraw_slot(target_game_id text, expected_revision integer default 0)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  current_status text;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.status = 'cancelled' then return 'unavailable'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  select status into current_status from sportmap.participations
    where game_id = target_game_id and player_id = actor for update;
  if not found then return 'unavailable'; end if;
  if current_status in ('withdrawn', 'rejected', 'expired') then return current_status; end if;
  if game.starts_at <= now() then return 'unavailable'; end if;

  update sportmap.participations set status = 'withdrawn', offer_expires_at = null
    where game_id = target_game_id and player_id = actor;
  perform sportmap.advance_waitlist(target_game_id);
  return 'withdrawn';
end;
$$;
revoke all on function public.sportmap_withdraw_slot(text, integer) from public, anon, authenticated;
grant execute on function public.sportmap_withdraw_slot(text, integer) to authenticated;
