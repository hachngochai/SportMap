-- A fixed pair takes the revised terms together, using its original allocations.
-- Keep the previous revision's answers so a retry cannot confirm a newer change.
create table sportmap.pickleball_pair_reconfirmations (
  pair_id uuid not null references sportmap.game_pair_requests on delete cascade,
  revision integer not null check(revision>0),
  inviter_confirmed boolean not null,
  partner_confirmed boolean not null,
  primary key(pair_id,revision)
);
alter table sportmap.pickleball_pair_reconfirmations enable row level security;
revoke all on sportmap.pickleball_pair_reconfirmations from public,anon,authenticated,sportmap_discovery_reader;

alter function public.sportmap_reconfirm_slot(text,integer) set schema sportmap;
alter function sportmap.sportmap_reconfirm_slot(text,integer) rename to reconfirm_individual_slot;
revoke all on function sportmap.reconfirm_individual_slot(text,integer) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_reconfirm_slot(target_game_id text,expected_revision integer)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  pair sportmap.game_pair_requests%rowtype;
  terms sportmap.pickleball_pair_reconfirmations%rowtype;
  approval timestamptz;
  held integer;
  waiting integer;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select * into g from sportmap.games where id=target_game_id and brief->'pickleball'->>'mode'='fixed' for update;
  if not found or g.status<>'open' or g.starts_at<=clock_timestamp() then
    return sportmap.reconfirm_individual_slot(target_game_id,expected_revision);
  end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  select * into pair from sportmap.active_fixed_pickleball_pairs(g,actor);
  if not found then return sportmap.reconfirm_individual_slot(target_game_id,expected_revision); end if;
  if not sportmap.pair_game_enabled(g) then return 'unavailable'; end if;

  perform sportmap.advance_waitlist(g.id);
  select d.approved_at into strict approval from sportmap.pickleball_pair_reviews d where d.pair_id=pair.id;
  select count(*),count(*) filter(where p.status='needs_reconfirmation') into held,waiting
    from sportmap.participations p
    where p.game_id=g.id and p.requested_at=approval and p.player_id in (pair.inviter_id,pair.partner_id)
      and p.status in ('confirmed','needs_reconfirmation');
  if held<>2 then
    update sportmap.participations p set status='expired',offer_expires_at=null
      where p.game_id=g.id and p.requested_at=approval and p.player_id in (pair.inviter_id,pair.partner_id)
        and p.status in ('confirmed','needs_reconfirmation');
    perform sportmap.advance_waitlist(g.id);
    return 'expired';
  end if;
  if waiting=0 then return 'confirmed'; end if;

  insert into sportmap.pickleball_pair_reconfirmations as r values(pair.id,g.schedule_revision,actor=pair.inviter_id,actor=pair.partner_id)
    on conflict(pair_id,revision) do update set inviter_confirmed=r.inviter_confirmed or excluded.inviter_confirmed,
      partner_confirmed=r.partner_confirmed or excluded.partner_confirmed
    returning * into terms;
  if not(terms.inviter_confirmed and terms.partner_confirmed) then return 'pair_confirmed_waiting'; end if;
  update sportmap.participations p set status='confirmed',offer_expires_at=null
    where p.game_id=g.id and p.requested_at=approval and p.player_id in (pair.inviter_id,pair.partner_id)
      and p.status='needs_reconfirmation';
  return 'confirmed';
end
$$;

create function public.sportmap_my_game_pairs_v3()
returns table(id uuid,game_id text,title text,status text,role text,schedule_revision integer,
  starts_at timestamptz,expires_at timestamptz,time_zone text,confirmed_offer boolean,waitlist_enabled boolean,fixed_seats boolean)
language sql stable security definer set search_path='' as $$
  select m.*,coalesce(g.brief->'pickleball'->>'mode'='fixed',false)
  from public.sportmap_my_game_pairs_v2() m join sportmap.games g on g.id=m.game_id
  where public.sportmap_account_access()
  union all select r.*,true from public.sportmap_my_fixed_pickleball_pairs() r
$$;

create or replace function sportmap.badminton_pair_seats(g sportmap.games)
returns table(pair_id uuid,first_seat text,second_seat text)
language sql stable set search_path='' as $$
  with seats as materialized (select * from sportmap.active_session_seats(g))
  select pair.id,first.seat_key,second.seat_key
  from sportmap.game_pair_requests pair
  join seats first on first.user_id=pair.inviter_id join seats second on second.user_id=pair.partner_id
  join sportmap.player_invites connection on connection.id=pair.connection_id and connection.status='accepted'
  where pair.game_id=g.id and pair.status='approved'
    and (g.sport_id<>'pickleball' or (
      exists(select from sportmap.active_fixed_pickleball_pairs(g,pair.inviter_id) p where p.id=pair.id)
      and exists(select from sportmap.active_fixed_pickleball_pairs(g,pair.partner_id) p where p.id=pair.id)))
$$;

revoke all on function public.sportmap_reconfirm_slot(text,integer),
  public.sportmap_my_game_pairs_v3() from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_reconfirm_slot(text,integer),public.sportmap_my_game_pairs_v3() to authenticated;
notify pgrst,'reload schema';
