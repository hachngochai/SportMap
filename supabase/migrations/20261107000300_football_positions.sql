-- Position capacity applies only to explicitly configured football games.
alter table sportmap.games
  add column goalkeeper_slots integer,
  add column outfield_slots integer,
  add constraint football_position_capacity check (
    (goalkeeper_slots is null and outfield_slots is null)
    or (sport_id = 'football' and goalkeeper_slots is not null and outfield_slots is not null
      and goalkeeper_slots between 0 and 100 and outfield_slots between 0 and 100
      and goalkeeper_slots + outfield_slots between 1 and 100)
  );
alter table sportmap.participations add column recruitment_position text
  check (recruitment_position in ('goalkeeper','outfield'));

-- All existing write paths serialize on the game row. Count held seats, including
-- live offers and people waiting to confirm a changed schedule, per position.
create function sportmap.position_open(game_id text, recruitment_position text, capacity integer)
returns integer
language sql stable set search_path = '' as $$
  select capacity - count(*)::integer
  from sportmap.participations p
  where p.game_id = $1 and p.recruitment_position = $2
    and p.status in ('confirmed','offered','needs_reconfirmation')
$$;
revoke all on function sportmap.position_open(text,text,integer) from public, anon, authenticated;

create function sportmap.public_position_capacity(target_game_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'goalkeeper', jsonb_build_object('total', g.goalkeeper_slots,
      'open', sportmap.position_open(g.id,'goalkeeper',g.goalkeeper_slots)),
    'outfield', jsonb_build_object('total', g.outfield_slots,
      'open', sportmap.position_open(g.id,'outfield',g.outfield_slots))
  )
  from sportmap.games g join sportmap.venues v on v.id = g.venue_id and v.is_public
  where g.id = target_game_id and g.goalkeeper_slots is not null and g.status in ('open','closed','cancelled')
$$;
revoke all on function sportmap.public_position_capacity(text) from public, anon, authenticated;
grant execute on function sportmap.public_position_capacity(text) to sportmap_discovery_reader;

create function public.sportmap_create_football_recruitment(
  request_id uuid, target_venue_id text, local_start timestamp, game_level text,
  game_choices jsonb, game_description text, game_brief jsonb, source_intent uuid,
  goalkeepers integer, outfield_players integer
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  new_id text := 'game-' || request_id::text;
  result text;
begin
  if actor is null then return 'forbidden'; end if;
  if goalkeepers is null or goalkeepers not between 0 and 100
    or outfield_players is null or outfield_players not between 0 and 100
    or goalkeepers + outfield_players not between 1 and 100
    or game_choices ? 'position' then return 'invalid'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:' || actor::text,0));
  select * into game from sportmap.games where id = new_id;
  if found and (game.host_user_id is distinct from actor or game.sport_id <> 'football'
    or game.goalkeeper_slots is distinct from goalkeepers or game.outfield_slots is distinct from outfield_players)
  then return 'invalid'; end if;

  result := public.sportmap_create_game_v2(request_id,'football',target_venue_id,local_start,
    goalkeepers + outfield_players,game_level,game_choices,game_description,game_brief,source_intent);
  if result = 'created' then
    update sportmap.games set goalkeeper_slots = goalkeepers, outfield_slots = outfield_players
      where id = new_id and host_user_id = actor and goalkeeper_slots is null;
  end if;
  return result;
end $$;
revoke all on function public.sportmap_create_football_recruitment(uuid,text,timestamp,text,jsonb,text,jsonb,uuid,integer,integer) from public, anon, authenticated;
grant execute on function public.sportmap_create_football_recruitment(uuid,text,timestamp,text,jsonb,text,jsonb,uuid,integer,integer) to authenticated;

create or replace function sportmap.advance_waitlist(target_game_id text)
returns void language plpgsql set search_path = '' as $$
declare
  game sportmap.games%rowtype;
  next_player uuid;
  tick timestamptz;
begin
  select * into game from sportmap.games where id = target_game_id for update;
  if not found then return; end if;
  tick := clock_timestamp();

  update sportmap.participations set status = 'expired', offer_expires_at = null
  where game_id = target_game_id and status in ('offered','needs_reconfirmation')
    and (offer_expires_at <= tick or game.status = 'cancelled');
  if found then
    select open_slots into game.open_slots from sportmap.games where id = target_game_id;
  end if;
  if game.status <> 'open' or game.starts_at <= tick or game.open_slots = 0
    or sportmap.waitlist_enabled(game.venue_id) is not true
    or exists (select from sportmap.participations p where p.game_id = game.id and p.status = 'offered')
  then return; end if;

  select p.player_id into next_player
  from sportmap.participations p
  where p.game_id = game.id and p.status = 'waitlisted'
    and (game.goalkeeper_slots is null or sportmap.position_open(game.id,p.recruitment_position,
      case p.recruitment_position when 'goalkeeper' then game.goalkeeper_slots when 'outfield' then game.outfield_slots end) > 0)
  order by p.requested_at,p.player_id limit 1 for update skip locked;
  if not found then return; end if;

  update sportmap.participations
  set status = 'offered', offer_expires_at = least(game.starts_at,tick + interval '15 minutes')
  where game_id = game.id and player_id = next_player;
  update sportmap.games set open_slots = open_slots - 1 where id = game.id;
end $$;

create or replace function sportmap.sweep_waitlists()
returns void language plpgsql set search_path = '' as $$
declare target text;
begin
  for target in
    select g.id from sportmap.games g
    where exists (
      select from sportmap.participations p where p.game_id = g.id and p.status in ('offered','needs_reconfirmation')
        and (p.offer_expires_at <= now() or g.status = 'cancelled')
    ) or (
      g.status = 'open' and g.starts_at > now() and g.open_slots > 0
      and sportmap.waitlist_enabled(g.venue_id) is true
      and exists (
        select from sportmap.participations p where p.game_id = g.id and p.status = 'waitlisted'
          and (g.goalkeeper_slots is null or sportmap.position_open(g.id,p.recruitment_position,
            case p.recruitment_position when 'goalkeeper' then g.goalkeeper_slots when 'outfield' then g.outfield_slots end) > 0)
      )
      and not exists (select from sportmap.participations p where p.game_id = g.id and p.status = 'offered')
    )
    order by g.starts_at,g.id limit 100 for update of g skip locked
  loop
    perform sportmap.advance_waitlist(target);
  end loop;
end $$;

create function public.sportmap_request_slot_v2(target_game_id text, expected_revision integer, target_position text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  entry sportmap.participations%rowtype;
  new_status text := 'pending';
  capacity integer;
  open_count integer;
begin
  if actor is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is null or game.host_user_id = actor or game.status = 'cancelled'
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;

  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  if game.goalkeeper_slots is not null then
    capacity := case target_position when 'goalkeeper' then game.goalkeeper_slots when 'outfield' then game.outfield_slots end;
    if coalesce(capacity,0) = 0 then return 'position_required'; end if;
  elsif target_position is not null then
    return 'position_required';
  end if;

  perform sportmap.advance_waitlist(game.id);
  select * into entry from sportmap.participations where game_id = game.id and player_id = actor;
  if entry.status in ('pending','confirmed','rejected','needs_reconfirmation','waitlisted','offered') then
    if entry.recruitment_position is distinct from target_position then return 'position_already_selected'; end if;
    return entry.status;
  end if;
  if game.status <> 'open' or game.starts_at <= clock_timestamp() then return 'unavailable'; end if;

  if capacity is null then
    select open_slots into open_count from sportmap.games where id = game.id;
  else
    open_count := sportmap.position_open(game.id,target_position,capacity);
  end if;
  if open_count <= 0 or exists (
    select from sportmap.participations p where p.game_id = game.id and p.status = 'waitlisted'
      and p.recruitment_position is not distinct from target_position
  ) then
    if sportmap.waitlist_enabled(game.venue_id) is true then new_status := 'waitlisted';
    elsif open_count <= 0 then return 'unavailable';
    end if;
  end if;
  insert into sportmap.participations (game_id,player_id,status,requested_at,recruitment_position)
  values (game.id,actor,new_status,clock_timestamp(),target_position)
  on conflict (game_id,player_id) do update
    set status = excluded.status, requested_at = excluded.requested_at,
      recruitment_position = excluded.recruitment_position;
  return new_status;
end $$;
revoke all on function public.sportmap_request_slot_v2(text,integer,text) from public, anon, authenticated;
grant execute on function public.sportmap_request_slot_v2(text,integer,text) to authenticated;

create or replace function public.sportmap_request_slot(target_game_id text, expected_revision integer default 0)
returns text language sql security definer set search_path = '' as $$
  select case result.status
    when 'position_required' then 'unavailable' else result.status end
  from public.sportmap_request_slot_v2(target_game_id,expected_revision,null) as result(status)
$$;

create or replace function public.sportmap_decide_slot(
  target_game_id text, target_player_id uuid, approve boolean, expected_revision integer default 0
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  entry sportmap.participations%rowtype;
  open_count integer;
  result text;
begin
  if actor is null or approve is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  select * into entry from sportmap.participations where game_id = game.id and player_id = target_player_id for update;
  if not found then return 'unavailable'; end if;
  if entry.status <> 'pending' then return entry.status; end if;
  if game.status <> 'open' or game.starts_at <= now()
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;

  if approve then
    perform sportmap.advance_waitlist(game.id);
    select open_slots into open_count from sportmap.games where id = game.id;
    if open_count <= 0 or (game.goalkeeper_slots is not null and coalesce(
      sportmap.position_open(game.id,entry.recruitment_position,
        case entry.recruitment_position when 'goalkeeper' then game.goalkeeper_slots when 'outfield' then game.outfield_slots end),0) <= 0)
      or (sportmap.waitlist_enabled(game.venue_id) is true and exists (
        select from sportmap.participations p where p.game_id = game.id and p.status = 'waitlisted'
          and p.recruitment_position is not distinct from entry.recruitment_position
      ))
    then return 'full'; end if;
    update sportmap.games set open_slots = open_slots - 1 where id = game.id;
  end if;
  update sportmap.participations set status = case when approve then 'confirmed' else 'rejected' end
  where game_id = game.id and player_id = target_player_id returning status into result;
  return result;
end $$;

create function public.sportmap_host_queue_v2()
returns table (game_id text,title text,starts_at timestamptz,player_id uuid,status text,schedule_revision integer,recruitment_position text)
language sql stable security definer set search_path = '' as $$
  select g.id,g.title_vi,g.starts_at,p.player_id,p.status,g.schedule_revision,p.recruitment_position
  from sportmap.games g join sportmap.participations p on p.game_id = g.id
  where g.host_user_id = (select auth.uid()) and g.starts_at > now() and g.status = 'open'
  order by (p.status <> 'pending'),g.starts_at,p.requested_at,p.player_id limit 100
$$;
revoke all on function public.sportmap_host_queue_v2() from public, anon, authenticated;
grant execute on function public.sportmap_host_queue_v2() to authenticated;
