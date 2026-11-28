-- The in-app event is the source of state. Email jobs keep an immutable delivery key,
-- then read the recipient and current game state immediately before contacting the provider.
alter table sportmap.countries add column session_email_enabled boolean not null default false;

create table sportmap.session_email_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  enabled boolean not null
);
alter table sportmap.session_email_preferences enable row level security;
revoke all on sportmap.session_email_preferences from public, anon, authenticated, sportmap_discovery_reader;

create table sportmap.session_email_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users on delete cascade,
  game_id text not null references sportmap.games on delete cascade,
  revision integer not null,
  kind text not null check (kind in ('PlayerJoined','WaitlistOffered','GameRescheduled','GameCancelled','Reminder')),
  source_key text not null,
  created_at timestamptz not null default clock_timestamp(),
  status text not null default 'pending' check (status in ('pending','sending','sent','discarded','failed')),
  attempts integer not null default 0 check (attempts between 0 and 6),
  next_attempt_at timestamptz not null default clock_timestamp(),
  lease_token uuid,
  lease_until timestamptz,
  delivered_at timestamptz,
  unique (recipient_id, source_key),
  check ((status = 'sending') = (lease_token is not null) and (status = 'sending') = (lease_until is not null))
);
create index session_email_due_idx on sportmap.session_email_outbox(next_attempt_at,id) where status in ('pending','sending');
alter table sportmap.session_email_outbox enable row level security;
revoke all on sportmap.session_email_outbox from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.email_available(place_id text) returns boolean
language sql stable set search_path='' as $$
  select exists (
    select from sportmap.venues v join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code
    where v.id=place_id and co.session_email_enabled
  )
$$;
revoke all on function sportmap.email_available(text) from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.enqueue_session_email(recipient uuid, target_game text, revision integer, kind text, source_key text)
returns void language sql set search_path='' as $$
  insert into sportmap.session_email_outbox(recipient_id,game_id,revision,kind,source_key)
  select recipient,g.id,revision,kind,source_key from sportmap.games g
  join sportmap.session_email_preferences pref on pref.user_id=recipient and pref.enabled
  where g.id=target_game and sportmap.email_available(g.venue_id)
  on conflict (recipient_id,source_key) do nothing
$$;
revoke all on function sportmap.enqueue_session_email(uuid,text,integer,text,text) from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.email_from_game_inbox() returns trigger
language plpgsql security definer set search_path='' as $$
declare event sportmap.game_events%rowtype;
begin
  select * into event from sportmap.game_events where id=new.event_id;
  if event.kind in ('PlayerJoined','WaitlistOffered','GameRescheduled','GameCancelled') then
    perform sportmap.enqueue_session_email(new.recipient_id,event.game_id,event.schedule_revision,event.kind,'event:'||event.id);
  end if;
  return null;
end
$$;
create trigger queue_game_email after insert on sportmap.game_inbox
for each row execute function sportmap.email_from_game_inbox();

create function sportmap.email_from_reminder() returns trigger
language plpgsql security definer set search_path='' as $$
declare game sportmap.games%rowtype;
begin
  if new.kind <> 'reminder' then return null; end if;
  select * into game from sportmap.games where id=substring(new.target_path from '^/games/([a-zA-Z0-9-]{1,80})$');
  if found then
    perform sportmap.enqueue_session_email(new.recipient_id,game.id,game.schedule_revision,'Reminder',new.dedup_key);
  end if;
  return null;
end
$$;
create trigger queue_session_reminder_email after insert on sportmap.user_notifications
for each row when (new.kind='reminder') execute function sportmap.email_from_reminder();
revoke all on function sportmap.email_from_game_inbox(),sportmap.email_from_reminder() from public, anon, authenticated, sportmap_discovery_reader;

create function public.sportmap_session_email_preference() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select enabled from sportmap.session_email_preferences where user_id=auth.uid()),false)
  where public.sportmap_account_access()
$$;

create function public.sportmap_set_session_email_preference(enabled boolean) returns text
language plpgsql security definer set search_path='' as $$
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if enabled is null then return 'invalid'; end if;
  insert into sportmap.session_email_preferences values(auth.uid(),enabled)
    on conflict(user_id) do update set enabled=excluded.enabled;
  return 'saved';
end
$$;
revoke all on function public.sportmap_session_email_preference(),public.sportmap_set_session_email_preference(boolean)
from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_session_email_preference(),public.sportmap_set_session_email_preference(boolean) to authenticated;

create function public.sportmap_lease_session_email(batch_size integer) returns table(id uuid, lease uuid)
language sql security definer set search_path='' as $$
  with recovered as (
    update sportmap.session_email_outbox o set status='failed',lease_token=null,lease_until=null
    where o.status='sending' and o.attempts=6 and o.lease_until <= now()
  ), queue as (
    select o.id from sportmap.session_email_outbox o
    where o.attempts<6 and (o.status='pending' or (o.status='sending' and o.lease_until<=now()))
      and o.next_attempt_at<=now()
    order by o.next_attempt_at,o.id limit greatest(0,least(batch_size,20)) for update skip locked
  )
  update sportmap.session_email_outbox o
  set status='sending',attempts=o.attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes'
  from queue where queue.id=o.id returning o.id,o.lease_token
$$;

create function public.sportmap_session_email_message(message_id uuid, lease uuid)
returns table(email text, kind text, target_path text, starts_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path='' as $$
  select u.email, o.kind,
    case when o.kind in ('WaitlistOffered','GameRescheduled') then '/my-games'
      else '/games/'||g.id end,
    g.starts_at, case when o.kind='WaitlistOffered' then coalesce(p.offer_expires_at,pair.expires_at) end
  from sportmap.session_email_outbox o
  join sportmap.games g on g.id=o.game_id and g.schedule_revision=o.revision
  join sportmap.venues v on v.id=g.venue_id and v.is_public
  join sportmap.session_email_preferences pref on pref.user_id=o.recipient_id and pref.enabled
  join auth.users u on u.id=o.recipient_id and u.email_confirmed_at is not null and u.email is not null
  left join sportmap.participations p on p.game_id=g.id and p.player_id=o.recipient_id
  left join lateral (
    select r.expires_at from sportmap.game_pair_requests r
    where r.game_id=g.id and r.status='offered' and r.revision=g.schedule_revision
      and o.recipient_id in (r.inviter_id,r.partner_id) and sportmap.pair_waitlist_eligible(r)
  ) pair on true
  where o.id=message_id and o.status='sending' and o.lease_token=lease and o.lease_until>now()
    and sportmap.email_available(g.venue_id)
    and g.id ~ '^[a-zA-Z0-9-]{1,80}$'
    and not exists (select from sportmap.account_restrictions a where a.user_id=o.recipient_id)
    and not exists (select from sportmap.player_invites i where i.status='blocked'
      and least(i.sender_id,i.recipient_id)=least(g.host_user_id,o.recipient_id)
      and greatest(i.sender_id,i.recipient_id)=greatest(g.host_user_id,o.recipient_id))
    and (
      (o.kind='GameCancelled' and g.status='cancelled')
      or (g.starts_at>now() and g.status='open' and case o.kind
        when 'PlayerJoined' then p.status='confirmed'
        when 'WaitlistOffered' then (p.status='offered' and p.offer_expires_at>now()) or pair.expires_at>now()
        when 'GameRescheduled' then p.status in ('confirmed','needs_reconfirmation','schedule_changed','pending','waitlisted','offered')
        when 'Reminder' then g.host_user_id=o.recipient_id or p.status='confirmed'
        else false end)
    )
$$;

create function public.sportmap_finish_session_email(message_id uuid, lease uuid, outcome text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if outcome is null or outcome not in ('sent','discarded','retry','failed') then return false; end if;
  update sportmap.session_email_outbox o
  set status=case when outcome='retry' then case when attempts>=6 then 'failed' else 'pending' end else outcome end,
    lease_token=null,lease_until=null,
    next_attempt_at=case when outcome='retry' then now()+make_interval(secs => 30 * power(2,attempts-1)) else next_attempt_at end,
    delivered_at=case when outcome='sent' then now() end
  where o.id=message_id and o.status='sending' and o.lease_token=lease and o.lease_until>now();
  return found;
end
$$;
revoke all on function public.sportmap_lease_session_email(integer),public.sportmap_session_email_message(uuid,uuid),
  public.sportmap_finish_session_email(uuid,uuid,text) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_lease_session_email(integer),public.sportmap_session_email_message(uuid,uuid),
  public.sportmap_finish_session_email(uuid,uuid,text) to sportmap_jobs;
notify pgrst, 'reload schema';
