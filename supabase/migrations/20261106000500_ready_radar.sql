-- Radar is an opt-in aggregate for one saved play cell and one sport.
alter table sportmap.cities add column ready_radar_enabled boolean not null default false;

create table sportmap.ready_radar (
  user_id uuid primary key references sportmap.player_profiles(user_id) on delete cascade,
  sport_id text not null references sportmap.sports,
  expires_at timestamptz not null,
  active boolean not null default true,
  next_scan_at timestamptz not null
);
alter table sportmap.ready_radar enable row level security;
revoke all on sportmap.ready_radar from public, anon, authenticated, sportmap_discovery_reader;
create index ready_radar_expiry_idx on sportmap.ready_radar(expires_at);

create function sportmap.stop_radar_on_profile_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update sportmap.ready_radar set active = false where user_id = old.user_id and sport_id = old.sport_id and active;
    return old;
  end if;
  update sportmap.ready_radar set active = false where user_id = new.user_id and active;
  return new;
end
$$;
revoke all on function sportmap.stop_radar_on_profile_change() from public, anon, authenticated;
create trigger stop_radar_on_area_change
  after update of visible, play_cell, city_id on sportmap.player_profiles
  for each row when (old.visible is distinct from new.visible or old.play_cell is distinct from new.play_cell or old.city_id is distinct from new.city_id)
  execute function sportmap.stop_radar_on_profile_change();
create trigger stop_radar_on_sport_removal
  after delete on sportmap.player_sports
  for each row execute function sportmap.stop_radar_on_profile_change();

create function public.sportmap_my_ready_radar(country text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'eligible', p.visible and p.play_cell is not null,
    'sport', case when r.active then r.sport_id end,
    'expiresAt', floor(extract(epoch from r.expires_at) * 1000)
  )
  from sportmap.player_profiles p
  join sportmap.cities c on c.id = p.city_id and c.country_code = country and c.ready_radar_enabled
  join sportmap.countries co on co.code = c.country_code and co.player_discovery_enabled
  left join sportmap.ready_radar r on r.user_id = p.user_id and r.expires_at > now()
  where p.user_id = (select auth.uid())
$$;

create function public.sportmap_set_ready_radar(country text, target_sport text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tick timestamptz;
begin
  if actor is null then return 'unavailable'; end if;
  -- The profile lock orders start/stop with other radar mutations for this account.
  perform pg_advisory_xact_lock(hashtextextended('sportmap:profile:' || actor::text, 0));
  if target_sport is null then
    update sportmap.ready_radar set active = false where user_id = actor and active;
    return 'saved';
  end if;
  perform 1 from sportmap.player_profiles p
  join sportmap.cities c on c.id = p.city_id and c.country_code = country and c.ready_radar_enabled
  join sportmap.countries co on co.code = c.country_code and co.player_discovery_enabled
  join sportmap.player_sports s on s.user_id = p.user_id and s.sport_id = target_sport
  where p.user_id = actor and p.visible and p.play_cell is not null
  for share of p;
  if not found then return 'unavailable'; end if;
  tick := clock_timestamp();
  insert into sportmap.ready_radar as prior(user_id, sport_id, expires_at, next_scan_at)
    values (actor, target_sport, tick + interval '20 minutes', tick)
  on conflict (user_id) do update set sport_id = excluded.sport_id, expires_at = excluded.expires_at,
    active = true, next_scan_at = excluded.next_scan_at
  where prior.expires_at <= tick;
  return case when found then 'saved' else 'limited' end;
end
$$;

create function public.sportmap_scan_ready_radar(country text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tick timestamptz := clock_timestamp();
  own_city text;
  own_cell text;
  own_sport text;
  own_expiry timestamptz;
  min_group integer;
  has_group boolean;
begin
  select p.city_id, p.play_cell, r.sport_id, r.expires_at, co.player_min_group
    into own_city, own_cell, own_sport, own_expiry, min_group
  from sportmap.ready_radar r
  join sportmap.player_profiles p on p.user_id = r.user_id
  join sportmap.cities c on c.id = p.city_id and c.country_code = country and c.ready_radar_enabled
  join sportmap.countries co on co.code = c.country_code and co.player_discovery_enabled
  join sportmap.player_sports s on s.user_id = p.user_id and s.sport_id = r.sport_id
  where r.user_id = actor and r.active and r.expires_at > tick and p.visible and p.play_cell is not null
  for update of r;
  if not found then return jsonb_build_object('status', 'unavailable'); end if;

  tick := clock_timestamp();
  update sportmap.ready_radar set next_scan_at = tick + interval '30 seconds'
  where user_id = actor and expires_at > tick and next_scan_at <= tick;
  if not found then return jsonb_build_object('status', 'limited'); end if;

  -- Return only the threshold bit. The viewer cannot supply a cell, radius or filters.
  select count(*) >= min_group into has_group from (
    select 1 from sportmap.player_profiles p
    join sportmap.ready_radar r on r.user_id = p.user_id
    join sportmap.player_sports s on s.user_id = p.user_id and s.sport_id = r.sport_id
    where p.city_id = own_city and p.play_cell = own_cell and p.visible and p.user_id <> actor
      and r.active and r.sport_id = own_sport and r.expires_at > tick
      and not exists (
        select from sportmap.player_invites i where i.status = 'blocked'
          and least(i.sender_id,i.recipient_id) = least(actor,p.user_id)
          and greatest(i.sender_id,i.recipient_id) = greatest(actor,p.user_id)
      )
    limit min_group
  ) peers;
  return jsonb_build_object('status', 'ok', 'hasGroup', has_group,
    'expiresAt', floor(extract(epoch from least(own_expiry, tick + interval '20 seconds')) * 1000));
end
$$;

revoke all on function public.sportmap_my_ready_radar(text), public.sportmap_set_ready_radar(text,text),
  public.sportmap_scan_ready_radar(text) from public, anon, authenticated;
grant execute on function public.sportmap_my_ready_radar(text), public.sportmap_set_ready_radar(text,text),
  public.sportmap_scan_ready_radar(text) to authenticated;

create or replace function public.sportmap_process_due_jobs()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare inserted integer;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('sportmap:due-jobs',0)) then return 0; end if;
  insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
  select member.id,'reminder','/games/' || g.id,
    'reminder:' || g.id || ':' || g.schedule_revision::text
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
  cross join lateral (
    select g.host_user_id as id where g.host_user_id is not null
    union select p.player_id from sportmap.participations p where p.game_id = g.id and p.status = 'confirmed'
  ) member
  left join sportmap.notification_preferences pref on pref.user_id = member.id
  where g.status = 'open' and g.starts_at > now() and g.starts_at <= now() + interval '1 hour'
    and coalesce(pref.reminders,true)
  on conflict do nothing;
  get diagnostics inserted = row_count;
  -- Bound storage for old private notifications and content snapshots.
  delete from sportmap.user_notifications where created_at < now() - interval '90 days';
  update sportmap.safety_reports set evidence = '' where evidence <> '' and created_at < now() - interval '30 days';
  -- Permissions are also checked by timestamp; physical cleanup bounds storage.
  delete from sportmap.player_discovery_grants where expires_at < clock_timestamp();
  delete from sportmap.player_search_limits where minute_bucket < clock_timestamp() - interval '1 hour';
  delete from sportmap.ready_radar where expires_at <= clock_timestamp();
  return inserted;
end
$$;
revoke all on function public.sportmap_process_due_jobs() from public,anon,authenticated;
grant execute on function public.sportmap_process_due_jobs() to sportmap_jobs;
