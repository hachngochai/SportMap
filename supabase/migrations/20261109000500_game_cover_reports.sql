alter table sportmap.avatar_uploads add column cover_report_key uuid not null default gen_random_uuid();
create unique index cover_report_key on sportmap.avatar_uploads(cover_report_key) where media_slot = 4;

alter table sportmap.safety_reports
  drop constraint safety_reports_target_kind_check,
  drop constraint safety_reports_reason_check,
  add check (target_kind in ('game','profile','direct_message','game_message','game_cover')),
  add check (reason in ('harassment','spam','fraud','unsafe_location','incorrect_details','other')
    or (target_kind = 'game_cover' and reason in ('image_rights','sensitive_image'))),
  add check (target_kind <> 'game_cover' or target_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');

create function public.sportmap_game_cover_access(target_game text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('visible', true, 'report_key',
    case when a.owner_id <> actor.id and co.safety_reports_enabled then a.cover_report_key end)
  from (select auth.uid() as id) actor
  join sportmap.avatar_uploads a on a.object_id = public.sportmap_cover_current(actor.id, target_game)
  join sportmap.games g on g.id = a.game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code
$$;

create function public.sportmap_cover_version(actor uuid, target_game text, version_key uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.object_id from sportmap.avatar_uploads a
  where a.object_id = public.sportmap_cover_current(actor, target_game)
    and a.cover_report_key = version_key
$$;

create function public.sportmap_report_game_cover(cover_key uuid, report_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  country text;
  target text;
  version uuid;
begin
  if actor is null then return 'forbidden'; end if;
  if cover_key is null or report_reason is null or report_reason not in ('image_rights','sensitive_image','other') then
    return 'invalid';
  end if;
  select co.code, a.game_id, a.object_id into country, target, version
  from sportmap.avatar_uploads a join sportmap.games g on g.id = a.game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.safety_reports_enabled
  where a.media_slot = 4 and a.cover_report_key = cover_key and a.owner_id <> actor
    and a.object_id = public.sportmap_cover_current(actor, g.id)
  for share of g;
  if not found or version is distinct from public.sportmap_cover_current(actor, target) then return 'unavailable'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sportmap:report:' || actor::text,0));
  if exists (select from sportmap.safety_reports r
    where r.reporter_id = actor and r.target_kind = 'game_cover' and r.target_id = cover_key::text and r.status = 'pending')
  then return 'saved'; end if;
  if (select count(*) from sportmap.safety_reports where reporter_id = actor and created_at > now() - interval '1 day') >= 5
    then return 'limited'; end if;
  insert into sportmap.safety_reports (reporter_id,target_kind,target_id,reason,country_code)
  values (actor,'game_cover',cover_key::text,report_reason,country);
  return 'saved';
end $$;

-- A queue entry is the only path to an image for a moderator. Evidence ceases
-- to be readable when the entry closes or the exact version has been retired.
create function public.sportmap_cover_reported(actor uuid, report_key bigint)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.object_id
  from sportmap.safety_reports r
  join sportmap.moderators m on m.country_code = r.country_code and m.user_id = actor
  join sportmap.countries c on c.code = m.country_code and c.core_features_enabled
  join sportmap.avatar_uploads a on a.cover_report_key = case when r.target_kind = 'game_cover' then r.target_id::uuid end
    and a.media_slot = 4
  join sportmap.games g on g.id = a.game_id and g.host_user_id = a.owner_id
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  where r.id = report_key and r.target_kind = 'game_cover' and r.status = 'pending' and a.state = 'active'
$$;

create function public.sportmap_remove_reported_game_cover(report_id bigint)
returns text language plpgsql security definer set search_path = '' as $$
declare
  report sportmap.safety_reports;
  target text;
begin
  select r.* into report from sportmap.safety_reports r
  join sportmap.moderators m on m.country_code = r.country_code and m.user_id = auth.uid()
  join sportmap.countries c on c.code = m.country_code and c.core_features_enabled
  where r.id = report_id and r.target_kind = 'game_cover' for update of r;
  if not found then return 'forbidden'; end if;
  if report.status <> 'pending' then return 'stale'; end if;

  select a.game_id into target from sportmap.avatar_uploads a
  where a.cover_report_key = report.target_id::uuid and a.media_slot = 4 and a.state = 'active';
  perform from sportmap.games g where g.id = target for update;
  if found then
    update sportmap.avatar_uploads a set state = 'retired', retired_at = now()
    where a.game_id = target and a.cover_report_key = report.target_id::uuid and a.media_slot = 4 and a.state = 'active';
  end if;
  return public.sportmap_resolve_report(report_id, 'reviewed');
end $$;

revoke all on function public.sportmap_game_cover_access(text), public.sportmap_report_game_cover(uuid,text),
  public.sportmap_cover_reported(uuid,bigint), public.sportmap_cover_version(uuid,text,uuid),
  public.sportmap_remove_reported_game_cover(bigint)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_game_cover_access(text), public.sportmap_report_game_cover(uuid,text),
  public.sportmap_remove_reported_game_cover(bigint) to authenticated;
grant execute on function public.sportmap_cover_reported(uuid,bigint),
  public.sportmap_cover_version(uuid,text,uuid) to service_role;
