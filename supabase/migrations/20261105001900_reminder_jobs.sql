do $$ begin
  if not exists (select from pg_catalog.pg_roles where rolname = 'sportmap_jobs') then
    create role sportmap_jobs nologin;
  end if;
end $$;

create function public.sportmap_process_due_jobs()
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
  return inserted;
end
$$;
revoke all on function public.sportmap_process_due_jobs() from public,anon,authenticated;
grant execute on function public.sportmap_process_due_jobs() to sportmap_jobs;
