alter table sportmap.countries add column public_game_covers_enabled boolean not null default false;
alter table sportmap.avatar_uploads add column public_cover_state text
  check (public_cover_state is null or (media_slot = 4 and public_cover_state in ('pending','approved','rejected')));
create index game_cover_public_queue_idx on sportmap.avatar_uploads (created_at, object_id)
  where media_slot = 4 and state = 'active' and public_cover_state = 'pending';

create function sportmap.public_cover_object(target_game text, version_key uuid default null)
returns table (object_id uuid, cover_key uuid)
language sql stable security definer set search_path = '' as $$
  select a.object_id, a.cover_report_key
  from sportmap.avatar_uploads a
  join sportmap.games g on g.id = a.game_id and g.host_user_id = a.owner_id
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.public_game_covers_enabled
  where g.id = target_game and g.status = 'open' and g.starts_at > now()
    and a.media_slot = 4 and a.state = 'active' and a.public_cover_state = 'approved'
    and (version_key is null or a.cover_report_key = version_key)
$$;

create function sportmap.public_cover_key(target_game text)
returns uuid language sql stable security definer set search_path = '' as $$
  select cover_key from sportmap.public_cover_object(target_game)
$$;

create function public.sportmap_cover_public(target_game text, version_key uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select object_id from sportmap.public_cover_object(target_game, version_key) where version_key is not null
$$;

create function public.sportmap_my_cover_publication(target_game text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('version', a.cover_report_key, 'state', coalesce(a.public_cover_state,'private'))
  from sportmap.avatar_uploads a
  join sportmap.games g on g.id = a.game_id and g.host_user_id = a.owner_id
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.public_game_covers_enabled
  where g.id = target_game and a.owner_id = (select auth.uid()) and g.status = 'open' and g.starts_at > now()
    and a.media_slot = 4 and a.state = 'active'
$$;

create function public.sportmap_request_cover_publication(target_game text, version_key uuid, publish boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or publish is null or version_key is null
    or not sportmap.lock_game_cover(actor, target_game, publish) then return 'unavailable'; end if;
  if publish and not exists (
    select from sportmap.games g join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    join sportmap.countries co on co.code = c.country_code and co.public_game_covers_enabled
    where g.id = target_game
  ) then return 'unavailable'; end if;
  update sportmap.avatar_uploads a
  set public_cover_state = case when not publish then null
    when a.public_cover_state = 'approved' then 'approved' else 'pending' end
  where a.game_id = target_game and a.owner_id = actor and a.cover_report_key = version_key
    and a.media_slot = 4 and a.state = 'active';
  return case when found then 'saved' else 'unavailable' end;
end $$;

create function sportmap.reviewable_public_cover(actor uuid)
returns table (object_id uuid, cover_key uuid, game_id text, title text, uploaded_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.object_id, a.cover_report_key, g.id, g.title_vi, a.created_at
  from sportmap.avatar_uploads a
  join sportmap.games g on g.id = a.game_id and g.host_user_id = a.owner_id
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.core_features_enabled and co.public_game_covers_enabled
  join sportmap.moderators m on m.country_code = co.code and m.user_id = actor
  where g.status = 'open' and g.starts_at > now() and a.media_slot = 4
    and a.state = 'active' and a.public_cover_state = 'pending' and a.owner_id <> actor
$$;

create function public.sportmap_public_cover_review_queue()
returns table (cover_key uuid, game_id text, title text)
language sql stable security definer set search_path = '' as $$
  select r.cover_key, r.game_id, r.title from sportmap.reviewable_public_cover((select auth.uid())) r
  order by r.uploaded_at, r.cover_key limit 20
$$;

create function public.sportmap_cover_review_image(actor uuid, version_key uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select object_id from sportmap.reviewable_public_cover(actor) where cover_key = version_key
$$;

create function public.sportmap_review_cover_publication(version_key uuid, approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target text;
begin
  if actor is null or version_key is null or approve is null then return 'unavailable'; end if;
  select r.game_id into target from sportmap.reviewable_public_cover(actor) r where r.cover_key = version_key;
  if not found then return 'unavailable'; end if;
  perform from sportmap.games g where g.id = target for update;
  update sportmap.avatar_uploads a set public_cover_state = case when approve then 'approved' else 'rejected' end
  where a.object_id = public.sportmap_cover_review_image(actor, version_key);
  return case when found then 'saved' else 'unavailable' end;
end $$;

-- The same version-specific report endpoint also accepts a report from someone
-- who can read an approved public cover.
create or replace function public.sportmap_report_game_cover(cover_key uuid, report_reason text)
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
    and a.object_id in (public.sportmap_cover_current(actor, g.id), public.sportmap_cover_public(g.id, cover_key))
  for share of g;
  if not found or (version is distinct from public.sportmap_cover_current(actor, target)
    and version is distinct from public.sportmap_cover_public(target, cover_key)) then return 'unavailable'; end if;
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

revoke all on function sportmap.public_cover_object(text,uuid), sportmap.public_cover_key(text),
  sportmap.reviewable_public_cover(uuid), public.sportmap_cover_public(text,uuid),
  public.sportmap_my_cover_publication(text), public.sportmap_request_cover_publication(text,uuid,boolean),
  public.sportmap_public_cover_review_queue(), public.sportmap_cover_review_image(uuid,uuid),
  public.sportmap_review_cover_publication(uuid,boolean)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function sportmap.public_cover_key(text) to sportmap_discovery_reader;
grant execute on function public.sportmap_cover_public(text,uuid), public.sportmap_cover_review_image(uuid,uuid) to service_role;
grant execute on function public.sportmap_my_cover_publication(text), public.sportmap_request_cover_publication(text,uuid,boolean),
  public.sportmap_public_cover_review_queue(), public.sportmap_review_cover_publication(uuid,boolean) to authenticated;
