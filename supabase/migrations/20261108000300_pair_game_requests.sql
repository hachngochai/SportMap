-- A pair requests together. After approval, each person owns an ordinary slot.
create table sportmap.game_pair_requests (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references sportmap.games(id) on delete cascade,
  connection_id uuid not null references sportmap.player_invites(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid not null references auth.users(id) on delete cascade,
  revision integer not null,
  status text not null check (status in ('invited','pending','approved','cancelled','rejected')),
  expires_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  check (inviter_id <> partner_id)
);
alter table sportmap.game_pair_requests enable row level security;
create index game_pair_requests_game_idx on sportmap.game_pair_requests(game_id);
create index game_pair_requests_inviter_idx on sportmap.game_pair_requests(inviter_id);
create index game_pair_requests_partner_idx on sportmap.game_pair_requests(partner_id);
create index game_pair_requests_connection_idx on sportmap.game_pair_requests(connection_id);

create function sportmap.pair_game_enabled(g sportmap.games)
returns boolean language sql stable set search_path = '' as $$
  select g.sport_id in ('badminton','pickleball','tennis')
    and g.game_choices->>'format' = 'doubles' and g.goalkeeper_slots is null
    and exists (
      select from sportmap.venues v
      join sportmap.cities c on c.id=v.city_id
      join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
      where v.id=g.venue_id and v.is_public
    )
$$;
revoke all on function sportmap.pair_game_enabled(sportmap.games) from public,anon,authenticated;

create function public.sportmap_pair_contacts(target_game_id text)
returns table(connection_id uuid, alias text)
language sql stable security definer set search_path = '' as $$
  select i.id, coalesce(nullif(p.display_name,''), 'Bạn chơi ' || upper(left(p.id::text,6)))
  from sportmap.games g
  join sportmap.player_invites i on i.sport_id=g.sport_id and i.status='accepted'
  join sportmap.player_profiles p on p.user_id=case when i.sender_id=auth.uid() then i.recipient_id else i.sender_id end
  where g.id=target_game_id and g.status='open' and g.starts_at>now()
    and g.host_user_id is not null and g.host_user_id not in (i.sender_id,i.recipient_id)
    and auth.uid() in (i.sender_id,i.recipient_id) and sportmap.pair_game_enabled(g)
  order by i.created_at desc,i.id limit 30
$$;

create function public.sportmap_my_game_pairs()
returns table(id uuid, game_id text, title text, status text, role text, schedule_revision integer,
  starts_at timestamptz, expires_at timestamptz, time_zone text)
language sql stable security definer set search_path = '' as $$
  select r.id,g.id,g.title_vi,r.status,
    case when g.host_user_id=a.id then 'host' when r.partner_id=a.id then 'partner' else 'inviter' end,
    g.schedule_revision,g.starts_at,r.expires_at,c.time_zone
  from (select auth.uid() as id) a
  join sportmap.game_pair_requests r on r.status in ('invited','pending') and r.expires_at>now()
  join sportmap.games g on g.id=r.game_id and g.schedule_revision=r.revision
  join sportmap.venues v on v.id=g.venue_id
  join sportmap.cities c on c.id=v.city_id
  join sportmap.player_invites i on i.id=r.connection_id and i.status='accepted'
  where g.host_user_id is not null and g.status='open' and g.starts_at>now() and sportmap.pair_game_enabled(g)
    and (a.id in (r.inviter_id,r.partner_id) or (a.id=g.host_user_id and r.status='pending'))
  order by (g.host_user_id=a.id or (r.partner_id=a.id and r.status='invited')) desc,g.starts_at,r.created_at,r.id
  limit 40
$$;

create function public.sportmap_change_game_pair(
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
      and q.expires_at>tick and q.status in ('invited','pending')
      and q.connection_id=connection.id;
    if found and r.inviter_id=actor then return r.status; end if;
    if exists (
      select from sportmap.game_pair_requests q
      join sportmap.player_invites i on i.id=q.connection_id and i.status='accepted'
      where q.game_id=g.id and q.revision=g.schedule_revision and q.expires_at>tick
        and q.status in ('invited','pending')
        and (q.inviter_id in (actor,partner) or q.partner_id in (actor,partner))
    ) or exists (
      select from sportmap.participations p where p.game_id=g.id and p.player_id in (actor,partner)
        and p.status in ('pending','confirmed','rejected','needs_reconfirmation','waitlisted','offered')
    ) then return 'conflict'; end if;
    if (select count(*) from sportmap.game_pair_requests q where q.inviter_id=actor and q.created_at>tick-interval '1 day')>=8
      or (select count(*) from sportmap.game_pair_requests q where q.game_id=g.id and q.revision=g.schedule_revision
        and q.status in ('invited','pending') and q.expires_at>tick)>=30 then return 'limited'; end if;
    insert into sportmap.game_pair_requests(game_id,connection_id,inviter_id,partner_id,revision,status,expires_at)
      values(g.id,connection.id,actor,partner,g.schedule_revision,'invited',least(g.starts_at,tick+interval '24 hours'));
    return 'invited';
  end if;

  select * into r from sportmap.game_pair_requests where id=target_id and game_id=g.id for update;
  if not found then return 'forbidden'; end if;
  if operation='cancel' then
    if actor not in (r.inviter_id,r.partner_id) then return 'forbidden'; end if;
  elsif operation='accept' then
    if actor<>r.partner_id then return 'forbidden'; end if;
  elsif operation in ('approve','reject') then
    if actor<>g.host_user_id then return 'forbidden'; end if;
  else return 'forbidden';
  end if;
  if r.revision<>g.schedule_revision then return 'stale'; end if;
  if operation='approve' and r.status='approved' then return 'approved'; end if;
  if operation='reject' and r.status='rejected' then return 'rejected'; end if;
  if operation='cancel' and r.status='cancelled' then return 'cancelled'; end if;
  if r.expires_at<=tick or r.status not in ('invited','pending') then return 'unavailable'; end if;

  if operation='cancel' then
    update sportmap.game_pair_requests set status='cancelled' where id=r.id;
    return 'cancelled';
  end if;
  if operation='reject' and r.status='pending' then
    update sportmap.game_pair_requests set status='rejected' where id=r.id;
    return 'rejected';
  end if;

  select * into connection from sportmap.player_invites where id=r.connection_id for share;
  if not found or connection.status<>'accepted' then return 'unavailable'; end if;
  if operation='accept' and r.status='pending' then return 'pending'; end if;
  if operation='accept' or (operation='approve' and r.status='pending') then
    if exists (
      select from sportmap.participations p where p.game_id=g.id and p.player_id in (r.inviter_id,r.partner_id)
        and p.status in ('pending','confirmed','rejected','needs_reconfirmation','waitlisted','offered')
    ) then return 'conflict'; end if;
  end if;
  if operation='accept' and r.status='invited' then
    update sportmap.game_pair_requests set status='pending',expires_at=g.starts_at where id=r.id;
    return 'pending';
  end if;
  if operation<>'approve' or r.status<>'pending' then return 'unavailable'; end if;

  perform sportmap.advance_waitlist(g.id);
  select open_slots into available from sportmap.games where id=g.id;
  if available<2 or exists (
    select from sportmap.participations p where p.game_id=g.id and p.status='waitlisted'
  ) then return 'full'; end if;

  update sportmap.games set open_slots=open_slots-2 where id=g.id;
  insert into sportmap.participations(game_id,player_id,status,requested_at,recruitment_position,offer_expires_at)
  values(g.id,r.inviter_id,'confirmed',tick,null,null),(g.id,r.partner_id,'confirmed',tick,null,null)
  on conflict (game_id,player_id) do update set status=excluded.status,requested_at=excluded.requested_at,
    recruitment_position=null,offer_expires_at=null;
  update sportmap.game_pair_requests set status='approved' where id=r.id;
  return 'approved';
end $$;

revoke all on function public.sportmap_pair_contacts(text),public.sportmap_my_game_pairs(),
  public.sportmap_change_game_pair(text,integer,text,uuid) from public,anon,authenticated;
grant execute on function public.sportmap_pair_contacts(text),public.sportmap_my_game_pairs(),
  public.sportmap_change_game_pair(text,integer,text,uuid) to authenticated;
