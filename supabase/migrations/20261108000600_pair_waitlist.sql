-- Pair holds consume the same game capacity as solo offers. Only confirmed
-- participations enter chat, attendance and the ordinary cancellation flow.
alter table sportmap.game_pair_requests
  drop constraint game_pair_requests_status_check,
  add constraint game_pair_requests_status_check
    check (status in ('invited','pending','queued','offered','approved','cancelled','rejected','expired')),
  add column queued_at timestamptz,
  add column inviter_confirmed boolean not null default false,
  add column partner_confirmed boolean not null default false,
  add constraint pair_waitlist_requires_queue_time
    check (status not in ('queued','offered') or queued_at is not null);

create unique index game_pair_one_offer_idx on sportmap.game_pair_requests(game_id) where status='offered';
create index game_pair_queue_order_idx on sportmap.game_pair_requests(game_id,queued_at,id) where status='queued';

create function sportmap.pair_waitlist_eligible(r sportmap.game_pair_requests)
returns boolean language sql stable set search_path = '' as $$
  select exists (select from sportmap.player_invites i where i.id=r.connection_id and i.status='accepted')
    and not exists (
      select from sportmap.participations p where p.game_id=r.game_id and p.player_id in (r.inviter_id,r.partner_id)
        and p.status in ('pending','confirmed','rejected','needs_reconfirmation','waitlisted','offered')
    )
$$;

create function sportmap.release_pair_hold()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status='offered' and (tg_op='DELETE' or new.status not in ('offered','approved')) then
    update sportmap.games set open_slots=open_slots+2 where id=old.game_id;
  end if;
  return null;
end $$;
create trigger release_pair_hold after update of status or delete on sportmap.game_pair_requests
for each row execute function sportmap.release_pair_hold();

create function sportmap.retire_pair_waitlist_on_game_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update sportmap.game_pair_requests set status='expired'
  where game_id=new.id and status in ('queued','offered');
  return null;
end $$;
create trigger retire_pair_waitlist_on_game_change after update of schedule_revision,status,host_user_id on sportmap.games
for each row when (new.schedule_revision is distinct from old.schedule_revision
  or new.status <> old.status or new.host_user_id is distinct from old.host_user_id)
execute function sportmap.retire_pair_waitlist_on_game_change();

revoke all on function sportmap.pair_waitlist_eligible(sportmap.game_pair_requests),
  sportmap.release_pair_hold(),sportmap.retire_pair_waitlist_on_game_change() from public,anon,authenticated;


create or replace function sportmap.advance_waitlist(target_game_id text)
returns void language plpgsql set search_path = '' as $$
declare
  game sportmap.games%rowtype;
  next_player uuid;
  next_pair sportmap.game_pair_requests%rowtype;
  tick timestamptz;
begin
  select * into game from sportmap.games where id = target_game_id for update;
  if not found then return; end if;
  tick := clock_timestamp();

  update sportmap.participations set status = 'expired', offer_expires_at = null
  where game_id = target_game_id and status in ('offered','needs_reconfirmation')
    and (offer_expires_at <= tick or game.status = 'cancelled');
  update sportmap.game_pair_requests r set status='expired'
  where r.game_id=game.id and r.status in ('queued','offered')
    and (r.expires_at<=tick or r.revision<>game.schedule_revision or game.status<>'open'
      or game.starts_at<=tick or game.host_user_id is null or sportmap.pair_game_enabled(game) is not true
      or sportmap.waitlist_enabled(game.venue_id) is not true or not sportmap.pair_waitlist_eligible(r));

  select open_slots into game.open_slots from sportmap.games where id=target_game_id;
  if game.status <> 'open' or game.starts_at <= tick or game.open_slots = 0
    or sportmap.waitlist_enabled(game.venue_id) is not true
    or exists (select from sportmap.participations p where p.game_id = game.id and p.status = 'offered')
    or exists (select from sportmap.game_pair_requests r where r.game_id=game.id and r.status='offered')
  then return; end if;

  select p.player_id into next_player
  from sportmap.participations p
  where p.game_id = game.id and p.status = 'waitlisted'
    and (game.goalkeeper_slots is null or sportmap.position_open(game.id,p.recruitment_position,
      case p.recruitment_position when 'goalkeeper' then game.goalkeeper_slots when 'outfield' then game.outfield_slots end) > 0)
  order by p.requested_at,p.player_id limit 1 for update skip locked;
  if found then
    update sportmap.participations
    set status = 'offered', offer_expires_at = least(game.starts_at,tick + interval '15 minutes')
    where game_id = game.id and player_id = next_player;
    update sportmap.games set open_slots = open_slots - 1 where id = game.id;
    return;
  end if;
  if game.open_slots < 2 or sportmap.pair_game_enabled(game) is not true then return; end if;

  select r.* into next_pair from sportmap.game_pair_requests r
  where r.game_id=game.id and r.status='queued' and sportmap.pair_waitlist_eligible(r)
  order by r.queued_at,r.id limit 1 for update;
  if not found then return; end if;

  update sportmap.game_pair_requests
  set status='offered',expires_at=least(game.starts_at,tick+interval '15 minutes')
  where id=next_pair.id;
  update sportmap.games set open_slots=open_slots-2 where id=game.id;
  if sportmap.inbox_enabled(game.venue_id) then
    insert into sportmap.game_events(game_id,player_id,kind,schedule_revision)
    values (game.id,next_pair.inviter_id,'WaitlistOffered',game.schedule_revision),
      (game.id,next_pair.partner_id,'WaitlistOffered',game.schedule_revision);
  end if;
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
      and not exists (select from sportmap.game_pair_requests r where r.game_id=g.id and r.status='offered')
    ) or exists (
      select from sportmap.game_pair_requests r where r.game_id=g.id and r.status in ('queued','offered')
        and (r.expires_at<=now() or r.revision<>g.schedule_revision or g.status<>'open' or g.starts_at<=now()
          or g.host_user_id is null or sportmap.pair_game_enabled(g) is not true
          or sportmap.waitlist_enabled(g.venue_id) is not true or not sportmap.pair_waitlist_eligible(r))
    ) or (
      g.status='open' and g.starts_at>now() and g.open_slots>=2 and g.host_user_id is not null
      and sportmap.pair_game_enabled(g) and sportmap.waitlist_enabled(g.venue_id)
      and exists (select from sportmap.game_pair_requests r where r.game_id=g.id and r.status='queued')
      and not exists (select from sportmap.game_pair_requests r where r.game_id=g.id and r.status='offered')
      and not exists (select from sportmap.participations p where p.game_id=g.id and p.status='offered')
    )
    order by g.starts_at,g.id limit 100 for update of g skip locked
  loop
    perform sportmap.advance_waitlist(target);
  end loop;
end $$;

create function public.sportmap_my_game_pairs_v2()
returns table(id uuid, game_id text, title text, status text, role text, schedule_revision integer,
  starts_at timestamptz, expires_at timestamptz, time_zone text, confirmed_offer boolean, waitlist_enabled boolean)
language sql stable security definer set search_path = '' as $$
  select r.id,g.id,g.title_vi,r.status,
    case when g.host_user_id=a.id then 'host' when r.partner_id=a.id then 'partner' else 'inviter' end,
    g.schedule_revision,g.starts_at,r.expires_at,c.time_zone,
    r.status='offered' and case when a.id=r.inviter_id then r.inviter_confirmed
      when a.id=r.partner_id then r.partner_confirmed else false end,
    sportmap.waitlist_enabled(g.venue_id) is true
  from (select auth.uid() as id) a
  join sportmap.game_pair_requests r on r.status in ('invited','pending','queued','offered') and r.expires_at>now()
  join sportmap.games g on g.id=r.game_id and g.schedule_revision=r.revision
  join sportmap.venues v on v.id=g.venue_id
  join sportmap.cities c on c.id=v.city_id
  join sportmap.player_invites i on i.id=r.connection_id and i.status='accepted'
  where g.host_user_id is not null and g.status='open' and g.starts_at>now() and sportmap.pair_game_enabled(g)
    and (a.id in (r.inviter_id,r.partner_id) or (a.id=g.host_user_id and r.status in ('pending','queued','offered')))
    and (r.status in ('invited','pending') or (sportmap.waitlist_enabled(g.venue_id) and sportmap.pair_waitlist_eligible(r)))
  order by (r.status='offered') desc,(g.host_user_id=a.id or (r.partner_id=a.id and r.status='invited')) desc,g.starts_at,r.created_at,r.id
  limit 40
$$;

revoke all on function public.sportmap_my_game_pairs_v2() from public,anon,authenticated;
grant execute on function public.sportmap_my_game_pairs_v2() to authenticated;

create or replace function public.sportmap_change_game_pair(
  target_game_id text, expected_revision integer, operation text, target_id uuid
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  g sportmap.games%rowtype;
  r sportmap.game_pair_requests%rowtype;
  connection sportmap.player_invites%rowtype;
  partner uuid;
  tick timestamptz;
  available integer;
begin
  if actor is null then return 'forbidden'; end if;
  select * into g from sportmap.games where id=target_game_id for update;
  tick := clock_timestamp();
  if not found or g.status <> 'open' or g.starts_at<=tick or g.host_user_id is null
    or sportmap.pair_game_enabled(g) is not true then return 'unavailable'; end if;
  if expected_revision is distinct from g.schedule_revision then return 'stale'; end if;

  if operation='invite' then
    if actor=g.host_user_id then return 'forbidden'; end if;
    select * into connection from sportmap.player_invites where id=target_id for share;
    if not found or connection.status<>'accepted' or connection.sport_id<>g.sport_id
      or actor not in (connection.sender_id,connection.recipient_id) then return 'forbidden'; end if;
    partner := case when actor=connection.sender_id then connection.recipient_id else connection.sender_id end;
    if partner=g.host_user_id then return 'forbidden'; end if;
    -- Serialize this sender's daily cap across games. Never acquire another game lock here.
    perform pg_advisory_xact_lock(hashtextextended('sportmap:pair:'||actor::text,0));
    select * into r from sportmap.game_pair_requests q where q.game_id=g.id and q.revision=g.schedule_revision
      and q.expires_at>tick and q.status in ('invited','pending','queued','offered')
      and q.connection_id=connection.id;
    if found and r.inviter_id=actor then return case when r.status in ('queued','offered') then 'pending' else r.status end; end if;
    if exists (
      select from sportmap.game_pair_requests q
      join sportmap.player_invites i on i.id=q.connection_id and i.status='accepted'
      where q.game_id=g.id and q.revision=g.schedule_revision and q.expires_at>tick
        and q.status in ('invited','pending','queued','offered')
        and (q.inviter_id in (actor,partner) or q.partner_id in (actor,partner))
    ) or exists (
      select from sportmap.participations p where p.game_id=g.id and p.player_id in (actor,partner)
        and p.status in ('pending','confirmed','rejected','needs_reconfirmation','waitlisted','offered')
    ) then return 'conflict'; end if;
    if (select count(*) from sportmap.game_pair_requests q where q.inviter_id=actor and q.created_at>tick-interval '1 day')>=8
      or (select count(*) from sportmap.game_pair_requests q where q.game_id=g.id and q.revision=g.schedule_revision
        and q.status in ('invited','pending','queued','offered') and q.expires_at>tick)>=30 then return 'limited'; end if;
    insert into sportmap.game_pair_requests(game_id,connection_id,inviter_id,partner_id,revision,status,expires_at)
      values(g.id,connection.id,actor,partner,g.schedule_revision,'invited',least(g.starts_at,tick+interval '24 hours'));
    return 'invited';
  end if;

  select * into r from sportmap.game_pair_requests where id=target_id and game_id=g.id for update;
  if not found then return 'forbidden'; end if;
  if operation='cancel' then
    if actor not in (r.inviter_id,r.partner_id) then return 'forbidden'; end if;
  elsif operation='confirm' then
    if actor not in (r.inviter_id,r.partner_id) then return 'forbidden'; end if;
  elsif operation='accept' then
    if actor<>r.partner_id then return 'forbidden'; end if;
  elsif operation in ('approve','reject','queue') then
    if actor<>g.host_user_id then return 'forbidden'; end if;
  else return 'forbidden';
  end if;
  if r.revision<>g.schedule_revision then return 'stale'; end if;
  if operation in ('approve','confirm','queue') and r.status='approved' then return 'approved'; end if;
  if operation='queue' and r.status in ('queued','offered') and r.expires_at>tick then return r.status; end if;
  if operation='reject' and r.status='rejected' then return 'rejected'; end if;
  if operation='cancel' and r.status='cancelled' then return 'cancelled'; end if;
  if r.expires_at<=tick or r.status not in ('invited','pending','queued','offered') then
    if r.status in ('queued','offered') then perform sportmap.advance_waitlist(g.id); end if;
    return 'unavailable';
  end if;

  if operation='cancel' then
    update sportmap.game_pair_requests set status='cancelled' where id=r.id;
    if r.status in ('queued','offered') then perform sportmap.advance_waitlist(g.id); end if;
    return 'cancelled';
  end if;
  if operation='reject' and r.status in ('pending','queued','offered') then
    update sportmap.game_pair_requests set status='rejected' where id=r.id;
    if r.status in ('queued','offered') then perform sportmap.advance_waitlist(g.id); end if;
    return 'rejected';
  end if;

  select * into connection from sportmap.player_invites where id=r.connection_id for share;
  if not found or connection.status<>'accepted' then
    if r.status in ('queued','offered') then perform sportmap.advance_waitlist(g.id); end if;
    return 'unavailable';
  end if;
  if operation='accept' and r.status='pending' then return 'pending'; end if;
  if not sportmap.pair_waitlist_eligible(r) then
    if r.status in ('queued','offered') then perform sportmap.advance_waitlist(g.id); end if;
    return 'conflict';
  end if;
  if operation='accept' and r.status='invited' then
    update sportmap.game_pair_requests set status='pending',expires_at=g.starts_at where id=r.id;
    return 'pending';
  end if;
  if operation='queue' and r.status='pending' then
    if sportmap.waitlist_enabled(g.venue_id) is not true then return 'unavailable'; end if;
    update sportmap.game_pair_requests set status='queued',queued_at=tick where id=r.id;
    perform sportmap.advance_waitlist(g.id);
    return (select status from sportmap.game_pair_requests where id=r.id);
  end if;

  if operation='confirm' and r.status='offered' then
    if sportmap.waitlist_enabled(g.venue_id) is not true or r.expires_at<=clock_timestamp() then
      perform sportmap.advance_waitlist(g.id);
      return 'unavailable';
    end if;
    r.inviter_confirmed := r.inviter_confirmed or actor=r.inviter_id;
    r.partner_confirmed := r.partner_confirmed or actor=r.partner_id;
    update sportmap.game_pair_requests
      set inviter_confirmed=r.inviter_confirmed,partner_confirmed=r.partner_confirmed where id=r.id;
    if not (r.inviter_confirmed and r.partner_confirmed) then return 'pair_confirmed_waiting'; end if;
  elsif operation='approve' and r.status='pending' then
    perform sportmap.advance_waitlist(g.id);
    select open_slots into available from sportmap.games where id=g.id;
    if available<2 or exists (
      select from sportmap.participations p where p.game_id=g.id and p.status='waitlisted'
    ) then return 'full'; end if;
    update sportmap.games set open_slots=open_slots-2 where id=g.id;
  else return 'unavailable';
  end if;

  insert into sportmap.participations(game_id,player_id,status,requested_at,recruitment_position,offer_expires_at)
  values(g.id,r.inviter_id,'confirmed',tick,null,null),(g.id,r.partner_id,'confirmed',tick,null,null)
  on conflict (game_id,player_id) do update set status=excluded.status,requested_at=excluded.requested_at,
    recruitment_position=null,offer_expires_at=null;
  update sportmap.game_pair_requests set status='approved' where id=r.id;
  if operation='confirm' then perform sportmap.advance_waitlist(g.id); end if;
  return 'approved';
end $$;
