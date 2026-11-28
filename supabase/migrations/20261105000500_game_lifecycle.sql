alter table sportmap.games add column cancellation_reason text
  constraint games_cancellation_reason_check check (cancellation_reason is null or (status = 'cancelled' and cancellation_reason in ('weather', 'venue', 'attendance', 'other')));

-- The discovery role keeps its existing table policy. Link access uses this
-- single-ID projection so completed, full and cancelled games stay readable.
create function sportmap.public_game(target_game_id text)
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
    g.accepts_requests, g.cancellation_reason
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where g.id = target_game_id and g.status in ('open', 'closed', 'cancelled') and v.is_public
$$;
revoke all on function sportmap.public_game(text) from public, anon, authenticated;
grant execute on function sportmap.public_game(text) to sportmap_discovery_reader;

create function public.sportmap_hosted_games()
returns table (
  game_id text, title text, starts_at timestamptz, time_zone text,
  open_slots integer, state text, is_public boolean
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
    v.is_public
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where g.host_user_id = (select auth.uid()) and g.status in ('open', 'closed', 'cancelled')
  order by (g.status in ('open', 'closed') and g.starts_at > now()) desc, g.starts_at desc, g.id
  limit 50
$$;

create function public.sportmap_cancel_game(target_game_id text, reason text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
begin
  if actor is null then return 'forbidden'; end if;
  if reason is null or reason not in ('weather', 'venue', 'attendance', 'other') then
    return 'invalid';
  end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if game.status = 'cancelled' then return 'cancelled'; end if;
  if game.status not in ('open', 'closed') or game.starts_at <= now() then return 'unavailable'; end if;

  update sportmap.games
  set status = 'cancelled', cancellation_reason = reason
  where id = target_game_id;
  return 'cancelled';
end
$$;

revoke all on function public.sportmap_hosted_games() from public, anon, authenticated;
revoke all on function public.sportmap_cancel_game(text, text) from public, anon, authenticated;
grant execute on function public.sportmap_hosted_games() to authenticated;
grant execute on function public.sportmap_cancel_game(text, text) to authenticated;

create or replace function public.sportmap_my_slots()
returns table (game_id text, title text, starts_at timestamptz, status text)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at,
    case when g.status = 'cancelled' and p.status in ('pending', 'confirmed') then 'cancelled' else p.status end
  from sportmap.participations p join sportmap.games g on g.id = p.game_id
  where p.player_id = (select auth.uid())
  order by g.starts_at desc, g.id
  limit 50
$$;

create or replace function public.sportmap_request_slot(target_game_id text)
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
  if not found or game.host_user_id is null or game.host_user_id = actor or game.status = 'cancelled'
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;

  select status into current_status from sportmap.participations
    where game_id = target_game_id and player_id = actor;
  if current_status in ('pending', 'confirmed', 'rejected') then return current_status; end if;
  if game.status <> 'open' or game.starts_at <= now() or game.open_slots = 0 then
    return 'unavailable';
  end if;

  insert into sportmap.participations (game_id, player_id, status)
    values (target_game_id, actor, 'pending')
    on conflict (game_id, player_id) do update
    set status = 'pending', requested_at = now();
  return 'pending';
end;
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
  if current_status in ('withdrawn', 'rejected') then return current_status; end if;
  if game.starts_at <= now() then return 'unavailable'; end if;

  update sportmap.participations set status = 'withdrawn'
    where game_id = target_game_id and player_id = actor;
  return 'withdrawn';
end;
$$;
