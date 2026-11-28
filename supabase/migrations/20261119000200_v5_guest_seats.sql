-- Guest seats spend the same open_slots allocation as existing individual and pair holds.
-- The game row is the lock shared by all admissions, capacity changes and guest transfers.
create table sportmap.game_guest_seats (
  id uuid primary key,
  game_id text not null references sportmap.games on delete cascade,
  alias text not null check (char_length(alias) between 1 and 60),
  position text check (position in ('goalkeeper', 'outfield')),
  state text not null default 'held' check (state in ('held', 'linked', 'released')),
  token_digest bytea unique,
  link_revision integer,
  link_expires_at timestamptz,
  linked_user_id uuid references auth.users on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  check ((token_digest is null) = (link_revision is null) and (token_digest is null) = (link_expires_at is null)),
  check (state = 'linked' or linked_user_id is null)
);
create index game_guest_seats_game_idx on sportmap.game_guest_seats(game_id, state);
alter table sportmap.game_guest_seats enable row level security;
revoke all on sportmap.game_guest_seats from public, anon, authenticated, sportmap_discovery_reader;

create or replace function sportmap.position_open(game_id text, recruitment_position text, capacity integer)
returns integer language sql stable set search_path = '' as $$
  select capacity
    - (select count(*)::integer from sportmap.participations p
       where p.game_id = $1 and p.recruitment_position = $2
         and p.status in ('confirmed', 'offered', 'needs_reconfirmation'))
    - (select count(*)::integer from sportmap.game_guest_seats s
       where s.game_id = $1 and s.position = $2 and s.state = 'held')
$$;

-- AA writes the format to sport_domain. Older doubles games keep their original format.
create or replace function sportmap.pair_game_enabled(g sportmap.games)
returns boolean language sql stable set search_path = '' as $$
  select g.sport_id in ('badminton', 'pickleball', 'tennis')
    and coalesce(g.sport_domain->>'formatId', g.game_choices->>'format') = 'doubles'
    and g.goalkeeper_slots is null
    and exists (
      select from sportmap.venues v
      join sportmap.cities c on c.id = v.city_id
      join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
      where v.id = g.venue_id and v.is_public
    )
$$;

create function sportmap.guest_seats_enabled(game sportmap.games) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select from sportmap.venues v join sportmap.cities c on c.id = v.city_id
    join sportmap.countries co on co.code = c.country_code
    where v.id = game.venue_id and v.is_public and co.session_locations_enabled
  )
$$;
revoke all on function sportmap.guest_seats_enabled(sportmap.games) from public, anon, authenticated, sportmap_discovery_reader;

create function public.sportmap_game_guests(target_game text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'revision', g.schedule_revision, 'openSlots', g.open_slots, 'positions', sportmap.public_position_capacity(g.id),
    'seats', coalesce((select jsonb_agg(jsonb_build_object(
      'id', s.id, 'alias', s.alias, 'position', s.position, 'state', s.state,
      'linkExpiresAt', case when s.link_revision = g.schedule_revision and s.link_expires_at > now()
         and s.state = 'held' then s.link_expires_at end
    ) order by s.created_at, s.id)
    from sportmap.game_guest_seats s where s.game_id = g.id and s.state <> 'released'), '[]')
  )
  from sportmap.games g
  where g.id = target_game and g.host_user_id = auth.uid()
    and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
    and g.status = 'open' and g.starts_at > now()
$$;

create function public.sportmap_reserve_guest_seat(
  target_game text, expected_revision integer, seat_id uuid, guest_alias text, guest_position text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  guest sportmap.game_guest_seats%rowtype;
  label text := btrim(guest_alias);
  position_limit integer;
begin
  if actor is null or not public.sportmap_account_access() then return 'forbidden'; end if;
  if seat_id is null or label is null or char_length(label) not between 1 and 60
    or label ~ '[[:cntrl:]]' or not sportmap.valid_game_description(label)
  then return 'invalid'; end if;

  select * into game from sportmap.games where id = target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if not sportmap.guest_seats_enabled(game) then return 'unavailable'; end if;
  select * into guest from sportmap.game_guest_seats where id = seat_id;
  if found then return case when guest.game_id = game.id and guest.alias = label and guest.position is not distinct from guest_position
    then 'saved' else 'invalid' end; end if;
  if game.status <> 'open' or game.starts_at <= clock_timestamp() then return 'unavailable'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  if game.goalkeeper_slots is null and guest_position is not null then return 'invalid'; end if;
  if game.goalkeeper_slots is not null then
    position_limit := case guest_position when 'goalkeeper' then game.goalkeeper_slots when 'outfield' then game.outfield_slots end;
    if position_limit is null then return 'invalid'; end if;
  end if;

  -- Resolve expired offers and give eligible waitlisted players their turn before adding a guest.
  perform sportmap.advance_waitlist(game.id);
  select open_slots into game.open_slots from sportmap.games where id = game.id;
  if game.open_slots <= 0 or (position_limit is not null and sportmap.position_open(game.id, guest_position, position_limit) <= 0)
  then return 'full'; end if;

  insert into sportmap.game_guest_seats (id, game_id, alias, position)
  values (seat_id, game.id, label, guest_position) on conflict (id) do nothing;
  if not found then return 'invalid'; end if;
  update sportmap.games set open_slots = open_slots - 1 where id = game.id;
  return 'saved';
end
$$;

create function public.sportmap_release_guest_seat(target_game text, expected_revision integer, seat_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare game sportmap.games%rowtype; guest sportmap.game_guest_seats%rowtype;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game for update;
  if not found or game.host_user_id is distinct from auth.uid() then return 'forbidden'; end if;
  if not sportmap.guest_seats_enabled(game) or game.status <> 'open' or game.starts_at <= clock_timestamp()
  then return 'unavailable'; end if;
  select * into guest from sportmap.game_guest_seats s where s.id = seat_id and s.game_id = game.id;
  if not found or guest.state = 'linked' then return 'unavailable'; end if;
  if guest.state = 'released' then return 'released'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  update sportmap.game_guest_seats set state = 'released' where id = guest.id;
  update sportmap.games set open_slots = open_slots + 1 where id = game.id;
  perform sportmap.advance_waitlist(game.id);
  return 'released';
end
$$;

create function public.sportmap_link_guest_seat(target_game text, expected_revision integer, seat_id uuid, link_token uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  game sportmap.games%rowtype;
  guest sportmap.game_guest_seats%rowtype;
  digest bytea;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if link_token is null then return 'invalid'; end if;
  select * into game from sportmap.games where id = target_game for update;
  if not found or game.host_user_id is distinct from auth.uid() then return 'forbidden'; end if;
  if not sportmap.guest_seats_enabled(game) or game.status <> 'open' or game.starts_at <= clock_timestamp()
  then return 'unavailable'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;
  select * into guest from sportmap.game_guest_seats s where s.id = seat_id and s.game_id = game.id;
  if not found or guest.state <> 'held' then return 'unavailable'; end if;
  digest := sha256(convert_to(link_token::text,'UTF8'));
  if digest = guest.token_digest then
    return case when guest.link_revision = game.schedule_revision and guest.link_expires_at > clock_timestamp()
      then 'saved' else 'invalid' end;
  end if;
  update sportmap.game_guest_seats set token_digest = digest, link_revision = game.schedule_revision,
    link_expires_at = least(game.starts_at, clock_timestamp() + interval '24 hours')
  where id = guest.id;
  return 'saved';
exception when unique_violation then return 'invalid';
end
$$;

create function public.sportmap_claim_guest_seat(target_game text, link_token uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  guest sportmap.game_guest_seats%rowtype;
  previous sportmap.participations%rowtype;
begin
  if actor is null or not public.sportmap_account_access() then return 'forbidden'; end if;
  if link_token is null then return 'invalid'; end if;
  select * into game from sportmap.games where id = target_game for update;
  if not found or not sportmap.guest_seats_enabled(game) or game.host_user_id is null
    or game.status <> 'open' or game.starts_at <= clock_timestamp() then return 'unavailable'; end if;
  if actor = game.host_user_id or exists (
    select from sportmap.player_invites i where i.status = 'blocked'
      and least(i.sender_id,i.recipient_id) = least(actor,game.host_user_id)
      and greatest(i.sender_id,i.recipient_id) = greatest(actor,game.host_user_id)
  ) then return 'forbidden'; end if;

  select * into guest from sportmap.game_guest_seats s
  where s.game_id = game.id and s.token_digest = sha256(convert_to(link_token::text,'UTF8'));
  if not found or guest.state = 'released' then return 'unavailable'; end if;
  if guest.link_revision is distinct from game.schedule_revision then return 'stale'; end if;
  select * into previous from sportmap.participations p where p.game_id = game.id and p.player_id = actor;
  if guest.state = 'linked' then
    return case when guest.linked_user_id = actor and previous.status = 'confirmed' then 'linked' else 'unavailable' end;
  end if;
  if guest.link_expires_at <= clock_timestamp() then return 'expired'; end if;
  if previous.status = 'rejected' then return 'forbidden'; end if;
  if exists (
    select from sportmap.game_pair_requests r where r.game_id = game.id
      and actor in (r.inviter_id,r.partner_id) and r.status in ('invited','pending','queued','offered')
      and r.revision = game.schedule_revision and r.expires_at > clock_timestamp()
  ) then return 'pair_active'; end if;

  update sportmap.game_guest_seats set state = 'linked', linked_user_id = actor where id = guest.id;
  if previous.status in ('confirmed','needs_reconfirmation','offered') then
    -- The member already holds a seat. Release their duplicate guest reservation.
    update sportmap.games set open_slots = open_slots + 1 where id = game.id;
    update sportmap.participations set status = 'confirmed', offer_expires_at = null
      where game_id = game.id and player_id = actor and status <> 'confirmed';
    perform sportmap.advance_waitlist(game.id);
  else
    -- Transfer the same hold without exposing a free seat or decrementing twice.
    insert into sportmap.participations(game_id, player_id, status, recruitment_position)
    values(game.id, actor, 'confirmed', guest.position)
    on conflict (game_id,player_id) do update set status = 'confirmed', offer_expires_at = null,
      recruitment_position = excluded.recruitment_position;
  end if;
  return 'linked';
end
$$;

revoke all on function public.sportmap_game_guests(text),
  public.sportmap_reserve_guest_seat(text,integer,uuid,text,text),public.sportmap_release_guest_seat(text,integer,uuid),
  public.sportmap_link_guest_seat(text,integer,uuid,uuid),public.sportmap_claim_guest_seat(text,uuid)
from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_game_guests(text),
  public.sportmap_reserve_guest_seat(text,integer,uuid,text,text),public.sportmap_release_guest_seat(text,integer,uuid),
  public.sportmap_link_guest_seat(text,integer,uuid,uuid),public.sportmap_claim_guest_seat(text,uuid)
to authenticated;
notify pgrst, 'reload schema';
