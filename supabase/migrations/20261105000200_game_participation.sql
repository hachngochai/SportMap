alter table sportmap.games
  add column host_user_id uuid references auth.users(id) on delete set null,
  add column accepts_requests boolean generated always as (host_user_id is not null) stored;

revoke select on sportmap.games from sportmap_discovery_reader;
grant select (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, accepts_requests)
  on sportmap.games to sportmap_discovery_reader;

create index games_host_idx on sportmap.games (host_user_id);

create table sportmap.participations (
  game_id text not null references sportmap.games(id) on delete cascade,
  player_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending', 'confirmed', 'rejected', 'withdrawn')),
  requested_at timestamptz not null default now(),
  primary key (game_id, player_id)
);
create index participations_player_idx on sportmap.participations (player_id);
alter table sportmap.participations enable row level security;

-- Deleting an account or withdrawing from a confirmed spot releases it once.
create function sportmap.release_confirmed_slot()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.status = 'confirmed' and (tg_op = 'DELETE' or new.status <> 'confirmed') then
    update sportmap.games set open_slots = open_slots + 1 where id = old.game_id;
  end if;
  return null;
end;
$$;
revoke all on function sportmap.release_confirmed_slot() from public;
create trigger release_confirmed_slot
  after update of status or delete on sportmap.participations
  for each row execute function sportmap.release_confirmed_slot();

create function public.sportmap_request_slot(target_game_id text)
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
  if not found or game.host_user_id is null or game.host_user_id = actor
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

create function public.sportmap_decide_slot(target_game_id text, target_player_id uuid, approve boolean)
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
    if game.open_slots = 0 then return 'full'; end if;
    update sportmap.games set open_slots = open_slots - 1 where id = target_game_id;
  end if;

  update sportmap.participations set status = case when approve then 'confirmed' else 'rejected' end
    where game_id = target_game_id and player_id = target_player_id
    returning status into current_status;
  return current_status;
end;
$$;

create function public.sportmap_withdraw_slot(target_game_id text)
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
  if not found then return 'unavailable'; end if;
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

create function public.sportmap_my_slots()
returns table (game_id text, title text, starts_at timestamptz, status text)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at, p.status
  from sportmap.participations p join sportmap.games g on g.id = p.game_id
  where p.player_id = (select auth.uid())
  order by g.starts_at desc, g.id
  limit 50
$$;

create function public.sportmap_host_queue()
returns table (game_id text, title text, starts_at timestamptz, player_id uuid, status text)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title_vi, g.starts_at, p.player_id, p.status
  from sportmap.games g join sportmap.participations p on p.game_id = g.id
  where g.host_user_id = (select auth.uid()) and g.starts_at > now() and g.status = 'open'
  order by (p.status <> 'pending'), g.starts_at, p.requested_at, p.player_id
  limit 100
$$;

revoke all on function public.sportmap_request_slot(text) from public, anon, authenticated;
revoke all on function public.sportmap_decide_slot(text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.sportmap_withdraw_slot(text) from public, anon, authenticated;
revoke all on function public.sportmap_my_slots() from public, anon, authenticated;
revoke all on function public.sportmap_host_queue() from public, anon, authenticated;

grant execute on function public.sportmap_request_slot(text) to authenticated;
grant execute on function public.sportmap_decide_slot(text, uuid, boolean) to authenticated;
grant execute on function public.sportmap_withdraw_slot(text) to authenticated;
grant execute on function public.sportmap_my_slots() to authenticated;
grant execute on function public.sportmap_host_queue() to authenticated;
