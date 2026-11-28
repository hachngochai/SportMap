alter table sportmap.countries add column game_inbox_enabled boolean not null default false;

create table sportmap.game_events (
  id bigint generated always as identity primary key,
  game_id text not null references sportmap.games on delete cascade,
  player_id uuid references auth.users(id) on delete cascade,
  kind text not null check (kind in ('SlotRequested', 'PlayerJoined', 'SlotRejected',
    'WaitlistOffered', 'GameRescheduled', 'GameCancelled')),
  schedule_revision integer not null,
  occurred_at timestamptz not null default clock_timestamp()
);
alter table sportmap.game_events enable row level security;
create index game_events_game_idx on sportmap.game_events (game_id);
create index game_events_player_idx on sportmap.game_events (player_id) where player_id is not null;
create unique index game_events_request_once_idx on sportmap.game_events (game_id, player_id, schedule_revision)
  where kind = 'SlotRequested';

create table sportmap.game_inbox (
  recipient_id uuid not null references auth.users(id) on delete cascade,
  event_id bigint not null references sportmap.game_events on delete cascade,
  read_at timestamptz,
  primary key (recipient_id, event_id)
);
alter table sportmap.game_inbox enable row level security;
create index game_inbox_event_idx on sportmap.game_inbox (event_id);

create function sportmap.inbox_enabled(venue_id text)
returns boolean
language sql stable set search_path = ''
as $$
  select country.game_inbox_enabled
  from sportmap.venues v
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries country on country.code = c.country_code
  where v.id = venue_id
$$;

create function sportmap.publish_slot_event()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  game sportmap.games%rowtype;
  event_kind text;
begin
  if tg_op = 'UPDATE' and old.status = new.status then return null; end if;
  event_kind := case new.status
    when 'pending' then 'SlotRequested'
    when 'confirmed' then 'PlayerJoined'
    when 'rejected' then 'SlotRejected'
    when 'offered' then 'WaitlistOffered'
  end;
  if event_kind is null then return null; end if;
  select * into game from sportmap.games where id = new.game_id;
  if sportmap.inbox_enabled(game.venue_id) is not true then return null; end if;

  insert into sportmap.game_events (game_id, player_id, kind, schedule_revision)
  values (new.game_id, new.player_id, event_kind, game.schedule_revision)
  on conflict do nothing;
  return null;
end
$$;

create function sportmap.publish_game_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  event_kind text;
begin
  event_kind := case
    when new.status = 'cancelled' and old.status <> 'cancelled' then 'GameCancelled'
    when new.schedule_revision <> old.schedule_revision then 'GameRescheduled'
  end;
  if event_kind is null or sportmap.inbox_enabled(new.venue_id) is not true then return null; end if;

  insert into sportmap.game_events (game_id, kind, schedule_revision)
  values (new.id, event_kind, new.schedule_revision);
  return null;
end
$$;

create function sportmap.project_game_inbox()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind = 'SlotRequested' then
    insert into sportmap.game_inbox (recipient_id, event_id)
    select g.host_user_id, new.id from sportmap.games g
    where g.id = new.game_id and g.host_user_id is not null;
  elsif new.player_id is not null then
    insert into sportmap.game_inbox (recipient_id, event_id) values (new.player_id, new.id);
  else
    insert into sportmap.game_inbox (recipient_id, event_id)
    select p.player_id, new.id from sportmap.participations p
    where p.game_id = new.game_id
      and (p.status in ('pending', 'confirmed', 'waitlisted', 'offered', 'needs_reconfirmation')
        or (new.kind = 'GameCancelled' and p.status = 'schedule_changed'));
  end if;
  return null;
end
$$;

revoke all on function sportmap.inbox_enabled(text) from public, anon, authenticated;
revoke all on function sportmap.publish_slot_event() from public, anon, authenticated;
revoke all on function sportmap.publish_game_change() from public, anon, authenticated;
revoke all on function sportmap.project_game_inbox() from public, anon, authenticated;

create trigger publish_slot_event
  after insert or update of status on sportmap.participations
  for each row execute function sportmap.publish_slot_event();
create trigger publish_game_change
  after update of schedule_revision, status on sportmap.games
  for each row execute function sportmap.publish_game_change();
create trigger project_game_inbox
  after insert on sportmap.game_events
  for each row execute function sportmap.project_game_inbox();

create function public.sportmap_my_game_inbox()
returns table (event_id text, game_id text, title text, kind text, occurred_at timestamptz, time_zone text, is_read boolean)
language sql stable security definer set search_path = ''
as $$
  select e.id::text, case when v.is_public then g.id end, g.title_vi,
    e.kind, e.occurred_at, c.time_zone, i.read_at is not null
  from sportmap.game_inbox i
  join sportmap.game_events e on e.id = i.event_id
  join sportmap.games g on g.id = e.game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where i.recipient_id = (select auth.uid())
  order by i.event_id desc
  limit 50
$$;

create function public.sportmap_read_game_inbox(target_event_id bigint)
returns void
language sql security definer set search_path = ''
as $$
  update sportmap.game_inbox set read_at = clock_timestamp()
  where event_id = target_event_id and recipient_id = (select auth.uid()) and read_at is null
$$;

revoke all on function public.sportmap_my_game_inbox() from public, anon, authenticated;
revoke all on function public.sportmap_read_game_inbox(bigint) from public, anon, authenticated;
grant execute on function public.sportmap_my_game_inbox() to authenticated;
grant execute on function public.sportmap_read_game_inbox(bigint) to authenticated;
