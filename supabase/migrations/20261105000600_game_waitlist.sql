alter table sportmap.countries add column waitlist_enabled boolean not null default false;

alter table sportmap.participations
  drop constraint participations_status_check,
  add column offer_expires_at timestamptz,
  add constraint participations_status_check check (
    status in ('pending', 'confirmed', 'rejected', 'withdrawn', 'waitlisted', 'offered', 'expired')
    and (status = 'offered') = (offer_expires_at is not null)
  );

create index participations_waitlist_order_idx on sportmap.participations (game_id, requested_at, player_id)
  where status = 'waitlisted';
create unique index participations_active_offer_idx on sportmap.participations (game_id)
  where status = 'offered';

create function sportmap.waitlist_enabled(venue_id text)
returns boolean
language sql stable set search_path = ''
as $$
  select country.waitlist_enabled
  from sportmap.venues v
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  where v.id = venue_id and v.is_public
$$;

create or replace function sportmap.release_confirmed_slot()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.status in ('confirmed', 'offered')
    and (tg_op = 'DELETE' or new.status not in ('confirmed', 'offered')) then
    update sportmap.games set open_slots = open_slots + 1 where id = old.game_id;
  end if;
  return null;
end;
$$;

-- The game lock is acquired before participation writes. The active offer
-- consumes capacity until accepted, released or expired.
create function sportmap.advance_waitlist(target_game_id text)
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
  where game_id = target_game_id and status = 'offered'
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

create function sportmap.sweep_waitlists()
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
      where p.game_id = g.id and p.status = 'offered'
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

revoke all on function sportmap.waitlist_enabled(text) from public, anon, authenticated;
revoke all on function sportmap.advance_waitlist(text) from public, anon, authenticated;
revoke all on function sportmap.sweep_waitlists() from public, anon, authenticated;

-- PGlite exercises the sweep directly. Supabase runs it every minute.
do $$
begin
  if exists (select from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('sportmap-waitlist-sweep', '* * * * *', 'select sportmap.sweep_waitlists()');
  end if;
end
$$;

create or replace function public.sportmap_request_slot(target_game_id text)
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

  perform sportmap.advance_waitlist(target_game_id);
  select status into current_status from sportmap.participations where game_id = target_game_id and player_id = actor;
  if current_status in ('pending', 'confirmed', 'rejected') then return current_status; end if;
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

create function public.sportmap_claim_waitlist(target_game_id text)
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

revoke all on function public.sportmap_claim_waitlist(text) from public, anon, authenticated;
grant execute on function public.sportmap_claim_waitlist(text) to authenticated;

create or replace function public.sportmap_my_slots()
returns table (game_id text, title text, starts_at timestamptz, status text)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at,
    case
      when g.status = 'cancelled' and p.status in ('pending', 'confirmed', 'waitlisted', 'offered', 'expired') then 'cancelled'
      when p.status = 'waitlisted' and g.starts_at <= now() then 'expired'
      when p.status = 'offered' and p.offer_expires_at <= now() then 'expired'
      else p.status
    end
  from sportmap.participations p join sportmap.games g on g.id = p.game_id
  where p.player_id = (select auth.uid())
  order by (g.starts_at > now() and p.status in ('offered', 'waitlisted', 'confirmed', 'pending')) desc, g.starts_at desc, g.id
  limit 50
$$;

create function public.sportmap_my_waitlist_offers()
returns table (game_id text, expires_at timestamptz, time_zone text)
language sql stable security definer set search_path = ''
as $$
  select p.game_id, p.offer_expires_at, c.time_zone from sportmap.participations p
  join sportmap.games g on g.id = p.game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where p.player_id = (select auth.uid()) and p.status = 'offered'
    and p.offer_expires_at > now() and g.status = 'open'
$$;
revoke all on function public.sportmap_my_waitlist_offers() from public, anon, authenticated;
grant execute on function public.sportmap_my_waitlist_offers() to authenticated;

create or replace function sportmap.public_game(target_game_id text)
returns table (
  title text, venue text, city text, time_zone text, currency text, starts_at timestamptz,
  open_slots integer, level text, fee_minor integer, state text,
  accepts_requests boolean, cancellation_reason text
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
    g.accepts_requests and (g.open_slots > 0 or sportmap.waitlist_enabled(g.venue_id) is true), g.cancellation_reason
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where g.id = target_game_id and g.status in ('open', 'closed', 'cancelled') and v.is_public
$$;

create or replace function public.sportmap_withdraw_slot(target_game_id text)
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

create or replace function public.sportmap_decide_slot(target_game_id text, target_player_id uuid, approve boolean)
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
