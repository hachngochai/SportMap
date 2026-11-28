alter table sportmap.participations add column court_pair_id uuid
  references sportmap.game_pair_requests(id) on delete set null;
alter table sportmap.participations add constraint participation_court_pair_status
  check (court_pair_id is null or status in ('confirmed','needs_reconfirmation'));
create index participation_court_pair_idx on sportmap.participations(court_pair_id) where court_pair_id is not null;

-- The pre-V5 approval RPC assigned the same clock timestamp to both seats.
-- Recover the latest approved request before that timestamp for those seats.
with approved as (
  select distinct on (r.game_id,least(r.inviter_id,r.partner_id),greatest(r.inviter_id,r.partner_id))
    r.id,r.game_id,r.inviter_id,r.partner_id
  from sportmap.game_pair_requests r
  join sportmap.games g on g.id=r.game_id and g.sport_id in ('badminton','tennis')
  join sportmap.participations a on a.game_id=r.game_id and a.player_id=r.inviter_id
  join sportmap.participations b on b.game_id=r.game_id and b.player_id=r.partner_id and b.requested_at=a.requested_at
  where r.status='approved' and r.created_at<=a.requested_at
    and a.status in ('confirmed','needs_reconfirmation') and b.status in ('confirmed','needs_reconfirmation')
  order by r.game_id,least(r.inviter_id,r.partner_id),greatest(r.inviter_id,r.partner_id),r.created_at desc,r.id desc
)
update sportmap.participations p set court_pair_id=approved.id from approved
where p.game_id=approved.game_id and p.player_id in (approved.inviter_id,approved.partner_id);

create function sportmap.attach_court_pair_seats() returns trigger
language plpgsql set search_path='' as $$
declare touched integer;
begin
  if exists(select from sportmap.games g where g.id=new.game_id and g.sport_id in ('badminton','tennis')) then
    -- Both registrations were written under the parent game lock by the approval RPC.
    update sportmap.participations p set court_pair_id=new.id
    where p.game_id=new.game_id and p.player_id in (new.inviter_id,new.partner_id) and p.status='confirmed';
    get diagnostics touched = row_count;
    if touched<>2 then raise exception 'pair_allocation_incomplete' using errcode='23514'; end if;
  end if;
  return null;
end
$$;

create trigger attach_court_pair_seats after update of status on sportmap.game_pair_requests
  for each row when (old.status is distinct from new.status and new.status='approved')
  execute function sportmap.attach_court_pair_seats();

create function sportmap.clear_court_pair_seat() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.status not in ('confirmed','needs_reconfirmation') or new.requested_at is distinct from old.requested_at then
    new.court_pair_id:=null;
  end if;
  return new;
end
$$;

create trigger clear_court_pair_seat before update of status,requested_at on sportmap.participations
  for each row when (old.court_pair_id is not null) execute function sportmap.clear_court_pair_seat();

create or replace function sportmap.badminton_pair_seats(g sportmap.games)
returns table(pair_id uuid,first_seat text,second_seat text)
language sql stable set search_path='' as $$
  with seats as materialized (select * from sportmap.active_session_seats(g))
  select pair.id,first.seat_key,second.seat_key
  from sportmap.game_pair_requests pair
  join seats first on first.user_id=pair.inviter_id join seats second on second.user_id=pair.partner_id
  join sportmap.player_invites connection on connection.id=pair.connection_id and connection.status='accepted'
  where pair.game_id=g.id and pair.status='approved'
    and case when g.sport_id='pickleball' then
      exists(select from sportmap.active_fixed_pickleball_pairs(g,pair.inviter_id) p where p.id=pair.id)
      and exists(select from sportmap.active_fixed_pickleball_pairs(g,pair.partner_id) p where p.id=pair.id)
    else (
      select count(*)=2 from sportmap.participations p
      where p.game_id=g.id and p.player_id in (pair.inviter_id,pair.partner_id) and p.court_pair_id=pair.id
    ) end
$$;

revoke all on function sportmap.attach_court_pair_seats(),sportmap.clear_court_pair_seat()
  from public,anon,authenticated,sportmap_discovery_reader;
