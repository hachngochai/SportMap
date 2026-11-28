alter table sportmap.countries
  add column core_features_enabled boolean not null default false;

create table sportmap.notification_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  reminders boolean not null default true,
  messages boolean not null default true
);
alter table sportmap.notification_preferences enable row level security;

create table sportmap.user_notifications (
  id bigint generated always as identity primary key,
  recipient_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed')),
  target_path text not null check (char_length(target_path) <= 180),
  dedup_key text not null check (char_length(dedup_key) <= 220),
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  unique (recipient_id,dedup_key)
);
alter table sportmap.user_notifications enable row level security;
create index user_notifications_recipient_idx on sportmap.user_notifications (recipient_id,id desc);

create function public.sportmap_my_notifications()
returns table (id text, kind text, target_path text, created_at timestamptz, is_read boolean)
language sql stable security definer set search_path = ''
as $$
  select n.id::text,n.kind,n.target_path,n.created_at,n.read_at is not null
  from sportmap.user_notifications n where n.recipient_id = (select auth.uid())
  order by n.id desc limit 100
$$;
create function public.sportmap_read_notification(notice_id bigint)
returns void
language sql security definer set search_path = ''
as $$ update sportmap.user_notifications set read_at = clock_timestamp()
  where id = notice_id and recipient_id = (select auth.uid()) and read_at is null $$;

create function public.sportmap_my_notification_preferences()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('reminders',coalesce(p.reminders,true),'messages',coalesce(p.messages,true))
  from (select auth.uid() as id) a left join sportmap.notification_preferences p on p.user_id = a.id
  where a.id is not null
$$;
create function public.sportmap_save_notification_preferences(reminders_enabled boolean,messages_enabled boolean)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return 'forbidden'; end if;
  if reminders_enabled is null or messages_enabled is null then return 'invalid'; end if;
  insert into sportmap.notification_preferences values (auth.uid(),reminders_enabled,messages_enabled)
  on conflict (user_id) do update set reminders = excluded.reminders,messages = excluded.messages;
  return 'saved';
end
$$;

create function sportmap.notify_message()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'player_messages' then
    insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
    select case when i.sender_id = new.sender_id then i.recipient_id else i.sender_id end,
      'direct_message','/players/chat/' || i.id::text,'direct:' || new.id::text
    from sportmap.player_invites i
    join sportmap.player_profiles p on p.user_id = new.sender_id
    join sportmap.cities c on c.id = p.city_id
    join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
    left join sportmap.notification_preferences pref
      on pref.user_id = case when i.sender_id = new.sender_id then i.recipient_id else i.sender_id end
    where i.id = new.invite_id and i.status = 'accepted' and coalesce(pref.messages,true)
    on conflict do nothing;
  else
    insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
    select member.id,'game_message','/games/' || g.id || '/chat','group:' || new.id::text
    from sportmap.games g
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
    cross join lateral (
      select g.host_user_id as id where g.host_user_id is not null
      union select p.player_id from sportmap.participations p where p.game_id = g.id and p.status = 'confirmed'
    ) member
    left join sportmap.notification_preferences pref on pref.user_id = member.id
    where g.id = new.game_id and member.id <> new.sender_id and coalesce(pref.messages,true)
      and not exists (select from sportmap.player_invites i where i.status = 'blocked'
        and least(i.sender_id,i.recipient_id) = least(member.id,new.sender_id)
        and greatest(i.sender_id,i.recipient_id) = greatest(member.id,new.sender_id))
    on conflict do nothing;
  end if;
  return null;
end
$$;
revoke all on function sportmap.notify_message() from public,anon,authenticated;
create trigger notify_direct_message after insert on sportmap.player_messages
  for each row execute function sportmap.notify_message();
create trigger notify_group_message after insert on sportmap.game_messages
  for each row execute function sportmap.notify_message();

revoke all on function public.sportmap_my_notifications() from public,anon,authenticated;
revoke all on function public.sportmap_read_notification(bigint) from public,anon,authenticated;
revoke all on function public.sportmap_my_notification_preferences() from public,anon,authenticated;
revoke all on function public.sportmap_save_notification_preferences(boolean,boolean) from public,anon,authenticated;
grant execute on function public.sportmap_my_notifications() to authenticated;
grant execute on function public.sportmap_read_notification(bigint) to authenticated;
grant execute on function public.sportmap_my_notification_preferences() to authenticated;
grant execute on function public.sportmap_save_notification_preferences(boolean,boolean) to authenticated;

create function public.sportmap_unread_count()
returns integer language sql stable security definer set search_path = ''
as $$
  select least(99,(
    (select count(*) from sportmap.user_notifications where recipient_id = auth.uid() and read_at is null) +
    (select count(*) from sportmap.game_inbox where recipient_id = auth.uid() and read_at is null)
  ))::integer
$$;
revoke all on function public.sportmap_unread_count() from public,anon,authenticated;
grant execute on function public.sportmap_unread_count() to authenticated;

create function sportmap.clear_obsolete_notifications()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.schedule_revision <> old.schedule_revision or new.status = 'cancelled' then
    delete from sportmap.user_notifications where kind = 'reminder' and target_path = '/games/' || new.id;
  end if;
  return null;
end
$$;
revoke all on function sportmap.clear_obsolete_notifications() from public,anon,authenticated;
create trigger clear_obsolete_notifications after update of schedule_revision,status on sportmap.games
  for each row execute function sportmap.clear_obsolete_notifications();
