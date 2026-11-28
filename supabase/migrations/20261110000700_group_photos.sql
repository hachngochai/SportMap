alter table sportmap.countries add column group_photos_enabled boolean not null default false;
alter table sportmap.avatar_uploads
  drop constraint avatar_uploads_check1,
  add column group_id uuid references sportmap.sport_groups on delete set null,
  add column group_review text,
  add constraint avatar_uploads_media_scope check (
    (media_slot between 0 and 3 and game_id is null and cover_consent_at is null and group_id is null and group_review is null)
    or (media_slot = 4 and cover_consent_at is not null and (game_id is not null or state = 'retired')
      and group_id is null and group_review is null)
    or (media_slot = 5 and cover_consent_at is not null and game_id is null and (group_id is not null or state = 'retired')
      and group_review is not null and group_review in ('pending','approved'))
  );
create unique index group_photo_active on sportmap.avatar_uploads(group_id) where state = 'active' and media_slot = 5;
create unique index group_photo_version on sportmap.avatar_uploads(cover_report_key) where media_slot = 5;
create index group_photo_group on sportmap.avatar_uploads(group_id) where group_id is not null;
create index group_photo_expiry on sportmap.avatar_uploads(created_at) where state = 'active' and media_slot = 5 and group_review = 'pending';

create table sportmap.group_photo_subjects (
  object_id uuid not null references sportmap.avatar_uploads on delete cascade,
  member_key uuid not null references sportmap.sport_group_members(id) on delete cascade,
  consented_at timestamptz,
  primary key (object_id, member_key)
);
create index group_photo_subject_member on sportmap.group_photo_subjects(member_key);
alter table sportmap.group_photo_subjects enable row level security;

create table sportmap.group_photo_reports (
  object_id uuid not null references sportmap.avatar_uploads on delete cascade,
  reporter uuid not null references auth.users on delete cascade,
  reason text not null check (reason in ('image_rights','sensitive_image','other')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  primary key (object_id, reporter)
);
create index group_photo_reports_reporter on sportmap.group_photo_reports(reporter,created_at);
alter table sportmap.group_photo_reports enable row level security;
revoke all on sportmap.group_photo_subjects, sportmap.group_photo_reports
  from public, anon, authenticated, service_role, sportmap_discovery_reader;

create function sportmap.enabled_group_photo_scope()
returns table (group_id uuid, owner_id uuid, name text, country_code text, can_report boolean)
language sql stable set search_path = '' as $$
  select g.id, g.owner_id, g.name, co.code, co.safety_reports_enabled
  from sportmap.sport_groups g join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
    and co.sport_groups_enabled and co.group_photos_enabled
$$;

create function sportmap.lock_group_photo(actor uuid, target_group uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform from sportmap.sport_groups g join sportmap.enabled_group_photo_scope() p on p.group_id = g.id
  where g.id = target_group and g.owner_id = actor for update of g;
  return found;
end $$;

create function public.sportmap_group_photo_begin(actor uuid, target_group uuid, request_key uuid, png_digest text, subjects uuid[], consent boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  if actor is null or request_key is null or png_digest is null or png_digest !~ '^[a-f0-9]{64}$'
    or consent is distinct from true or cardinality(subjects) is null or cardinality(subjects) > 12
    then return jsonb_build_object('state','unavailable'); end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,374981));
  perform from auth.users where id = actor for key share;
  if not found then return jsonb_build_object('state','forbidden'); end if;
  if not sportmap.lock_group_photo(actor,target_group) then return jsonb_build_object('state','unavailable'); end if;
  if cardinality(subjects) <> (
    select count(*) from sportmap.sport_group_members m where m.group_id = target_group and m.approved
      and m.user_id <> actor and m.id = any(subjects) and not sportmap.group_blocked(actor,m.user_id)
  ) then return jsonb_build_object('state','unavailable'); end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where owner_id = actor and state = 'pending' and created_at <= now() - interval '2 minutes';

  select * into upload from sportmap.avatar_uploads where owner_id = actor and request_id = request_key;
  if found then
    if upload.digest <> png_digest or upload.state = 'retired' or upload.media_slot <> 5 or upload.group_id is distinct from target_group
      or (select array(select s.member_key from sportmap.group_photo_subjects s where s.object_id = upload.object_id order by s.member_key))
        <> array(select member_key from unnest(subjects) member_key order by member_key)
    then return jsonb_build_object('state','conflict'); end if;
    return jsonb_build_object('state',upload.state,'id',upload.object_id);
  end if;
  if exists (select from sportmap.avatar_uploads where owner_id = actor and state = 'pending') then
    return jsonb_build_object('state','busy'); end if;
  if (select count(*) from sportmap.avatar_uploads where owner_id = actor and created_at > now() - interval '20 minutes') >= 6 then
    return jsonb_build_object('state','limited'); end if;
  insert into sportmap.avatar_uploads(owner_id,request_id,digest,media_slot,group_id,group_review,cover_consent_at)
  values (actor,request_key,png_digest,5,target_group,'pending',now()) returning * into upload;
  insert into sportmap.group_photo_subjects(object_id,member_key)
  select upload.object_id,member_key from unnest(subjects) member_key;
  return jsonb_build_object('state','pending','id',upload.object_id);
end $$;

create function public.sportmap_group_photo_activate(actor uuid, target_group uuid, object_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  perform from auth.users where id = actor for key share;
  if not found or not sportmap.lock_group_photo(actor,target_group) then return false; end if;
  select * into upload from sportmap.avatar_uploads where owner_id = actor and object_id = object_key
    and group_id = target_group and media_slot = 5 for update;
  if not found then return false; end if;
  if upload.state = 'active' then return true; end if;
  if upload.state <> 'pending' or upload.created_at <= now() - interval '2 minutes' then return false; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where group_id = target_group and media_slot = 5 and state = 'active';
  update sportmap.avatar_uploads set state = 'active' where object_id = object_key;
  return true;
end $$;

create function public.sportmap_group_photo_remove(actor uuid, target_group uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform from sportmap.sport_groups where id = target_group and owner_id = actor for update;
  if not found then return false; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where group_id = target_group and media_slot = 5 and owner_id = actor and state in ('active','pending');
  return true;
end $$;

create function public.sportmap_group_photo_current(actor uuid, target_group uuid, version_key uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.object_id
  from sportmap.avatar_uploads a
  join sportmap.enabled_group_photo_scope() g on g.group_id = a.group_id and g.owner_id = a.owner_id
  join sportmap.sport_group_members m on m.group_id = g.group_id and m.user_id = actor and m.approved
  where a.media_slot = 5 and a.state = 'active' and a.group_id = target_group
    and (a.group_review = 'approved' or a.created_at > now() - interval '7 days')
    and (a.cover_report_key = version_key or (version_key is null and actor = g.owner_id))
    and not sportmap.group_blocked(actor,g.owner_id)
    and (actor = g.owner_id or not exists (
      select from sportmap.group_photo_reports r
      where r.object_id = a.object_id and r.resolved_at is null and r.reason = 'sensitive_image'
    ))
    and not exists (
      select from sportmap.group_photo_subjects s
      join sportmap.sport_group_members subject on subject.id = s.member_key
      where s.object_id = a.object_id and (sportmap.group_blocked(actor,subject.user_id) or sportmap.group_blocked(g.owner_id,subject.user_id))
    )
    and (actor = g.owner_id or a.group_review = 'approved' or exists (
      select from sportmap.group_photo_subjects s where s.object_id = a.object_id and s.member_key = m.id
    ))
$$;

create function public.sportmap_group_photo_summary(target_group uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('version',a.cover_report_key,'review',a.group_review,'visible',a.object_id = access.object_id,
    'needsConsent', exists (select from sportmap.group_photo_subjects s where s.object_id = a.object_id and s.member_key = m.id and s.consented_at is null),
    'subject', exists (select from sportmap.group_photo_subjects s where s.object_id = a.object_id and s.member_key = m.id),
    'waiting', case when a.owner_id = actor.id then (
      select count(*) from sportmap.group_photo_subjects s where s.object_id = a.object_id and s.consented_at is null
    ) end,
    'canReport', g.can_report and a.owner_id <> actor.id and a.object_id = access.object_id)
  from (select auth.uid() as id) actor
  join sportmap.avatar_uploads a on a.group_id = target_group and a.media_slot = 5 and a.state = 'active'
  join sportmap.enabled_group_photo_scope() g on g.group_id = a.group_id
  join sportmap.sport_group_members m on m.group_id = g.group_id and m.user_id = actor.id and m.approved
  cross join lateral (select public.sportmap_group_photo_current(actor.id,target_group,a.cover_report_key) as object_id) access
  where a.object_id = access.object_id or (g.owner_id = actor.id and (a.group_review = 'approved' or a.created_at > now() - interval '7 days')) or exists (
    select from sportmap.group_photo_subjects s where s.object_id = a.object_id and s.member_key = m.id
  )
$$;

create function public.sportmap_consent_group_photo(target_group uuid, version_key uuid, approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target uuid;
  subject_key uuid;
begin
  if actor is null or approve is null then return 'unavailable'; end if;
  perform from sportmap.sport_groups where id = target_group for update;
  if not found then return 'unavailable'; end if;
  -- A subject can always withdraw, even after the owner blocks them.
  select a.object_id, m.id into target,subject_key
  from sportmap.avatar_uploads a
  join sportmap.group_photo_subjects s on s.object_id = a.object_id
  join sportmap.sport_group_members m on m.id = s.member_key and m.user_id = actor and m.approved
  where a.group_id = target_group and a.cover_report_key = version_key and a.media_slot = 5 and a.state = 'active';
  if not found then return 'unavailable'; end if;
  if approve then
    if target is distinct from public.sportmap_group_photo_current(actor,target_group,version_key) then return 'unavailable'; end if;
    update sportmap.group_photo_subjects set consented_at = coalesce(consented_at,now())
    where object_id = target and member_key = subject_key;
  else
    update sportmap.avatar_uploads set state = 'retired', retired_at = now() where object_id = target;
  end if;
  return 'saved';
end $$;

create function sportmap.group_photo_moderation(actor uuid)
returns table (object_id uuid, version_key uuid, group_id uuid, name text, reason text, can_approve boolean, created_at timestamptz)
language sql stable set search_path = '' as $$
  select a.object_id,a.cover_report_key,g.group_id,g.name,r.reason,
    r.reason is null,a.created_at
  from sportmap.avatar_uploads a
  join sportmap.enabled_group_photo_scope() g on g.group_id = a.group_id
  join sportmap.moderators m on m.country_code = g.country_code and m.user_id = actor
  left join lateral (
    select report.reason from sportmap.group_photo_reports report
    where report.object_id = a.object_id and report.resolved_at is null
    order by (report.reason = 'sensitive_image') desc, report.created_at limit 1
  ) r on true
  where a.media_slot = 5 and a.state = 'active' and a.owner_id <> actor
    and not exists (
      select from sportmap.group_photo_subjects s join sportmap.sport_group_members gm on gm.id = s.member_key
      where s.object_id = a.object_id and gm.user_id = actor
    )
    and (r.reason is not null or (
      a.group_review = 'pending' and a.created_at > now() - interval '7 days'
      and not exists (select from sportmap.group_photo_subjects s where s.object_id = a.object_id and s.consented_at is null)
    ))
$$;

create function public.sportmap_group_photo_queue()
returns table (version_key uuid,name text,reason text,can_approve boolean)
language sql stable security definer set search_path = '' as $$
  select p.version_key,p.name,p.reason,p.can_approve from sportmap.group_photo_moderation((select auth.uid())) p
  order by (p.reason = 'sensitive_image') desc nulls last, p.created_at, p.version_key limit 20
$$;

create function public.sportmap_group_photo_review_image(actor uuid, version_key uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.object_id from sportmap.group_photo_moderation(actor) p where p.version_key = sportmap_group_photo_review_image.version_key
$$;

create function public.sportmap_review_group_photo(version_key uuid, decision text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target_group uuid;
  target uuid;
  ready boolean;
begin
  if decision is null or decision not in ('approve','remove','dismiss') then return 'invalid'; end if;
  select p.group_id into target_group from sportmap.group_photo_moderation(actor) p where p.version_key = sportmap_review_group_photo.version_key;
  if not found then return 'unavailable'; end if;
  perform from sportmap.sport_groups where id = target_group for update;
  select p.object_id,p.can_approve into target,ready from sportmap.group_photo_moderation(actor) p
  where p.version_key = sportmap_review_group_photo.version_key;
  if not found then return 'unavailable'; end if;
  if decision = 'approve' and ready then
    update sportmap.avatar_uploads set group_review = 'approved' where object_id = target;
  elsif decision = 'remove' then
    update sportmap.avatar_uploads set state = 'retired', retired_at = now() where object_id = target;
  elsif decision <> 'dismiss' or ready then return 'unavailable';
  end if;
  update sportmap.group_photo_reports set resolved_at = now() where object_id = target and resolved_at is null;
  return 'saved';
end $$;

create function public.sportmap_report_group_photo(target_group uuid, version_key uuid, reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target uuid;
begin
  if actor is null or reason is null or reason not in ('image_rights','sensitive_image','other') then return 'invalid'; end if;
  perform from sportmap.sport_groups g join sportmap.enabled_group_photo_scope() p on p.group_id = g.id and p.can_report
  where g.id = target_group and g.owner_id <> actor for update of g;
  if not found then return 'unavailable'; end if;
  target := public.sportmap_group_photo_current(actor,target_group,version_key);
  if target is null then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:report:' || actor::text,0));
  if exists (select from sportmap.group_photo_reports r where r.object_id = target and r.reporter = actor) then return 'saved'; end if;
  if (select count(*) from sportmap.group_photo_reports r where r.reporter = actor and r.created_at > now() - interval '1 day') >= 5
    then return 'limited'; end if;
  insert into sportmap.group_photo_reports(object_id,reporter,reason) values(target,actor,reason);
  return 'saved';
end $$;

create function sportmap.retire_group_photo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'sport_groups' then
    update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where group_id = old.id and media_slot = 5 and state <> 'retired';
  else
    update sportmap.avatar_uploads a set state = 'retired', retired_at = now()
    where a.media_slot = 5 and a.state <> 'retired' and exists (
      select from sportmap.group_photo_subjects s where s.member_key = old.id and s.object_id = a.object_id
    );
  end if;
  return old;
end $$;
create trigger retire_group_photo before delete on sportmap.sport_groups
  for each row execute function sportmap.retire_group_photo();
create trigger retire_group_photo_subject before delete on sportmap.sport_group_members
  for each row execute function sportmap.retire_group_photo();

create function sportmap.retire_group_photos_on_profile_privacy()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or (old.visible and (not new.visible or (old.disclose_profile and not new.disclose_profile))) then
    update sportmap.avatar_uploads a set state = 'retired', retired_at = now()
    where a.media_slot = 5 and a.state <> 'retired'
      and (a.owner_id = old.user_id or exists (
        select from sportmap.group_photo_subjects s join sportmap.sport_group_members m on m.id = s.member_key
        where s.object_id = a.object_id and m.user_id = old.user_id
      ));
  end if;
  return null;
end $$;
create trigger retire_group_photos_on_privacy after delete or update of visible,disclose_profile on sportmap.player_profiles
  for each row execute function sportmap.retire_group_photos_on_profile_privacy();

create or replace function public.sportmap_process_due_jobs()
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if not pg_try_advisory_xact_lock(hashtextextended('sportmap:due-jobs',0)) then return 0; end if;
  delete from sportmap.pilot_game_journeys where started_at < now() - interval '120 days';
  delete from sportmap.pilot_connection_attempts where invited_at < now() - interval '120 days';
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where media_slot = 5 and state = 'active' and group_review = 'pending' and created_at <= now() - interval '7 days';
  return sportmap.sportmap_process_due_jobs();
end $$;

revoke all on function sportmap.enabled_group_photo_scope(), sportmap.lock_group_photo(uuid,uuid),
  sportmap.group_photo_moderation(uuid), sportmap.retire_group_photo(), sportmap.retire_group_photos_on_profile_privacy(),
  public.sportmap_group_photo_begin(uuid,uuid,uuid,text,uuid[],boolean),
  public.sportmap_group_photo_activate(uuid,uuid,uuid), public.sportmap_group_photo_remove(uuid,uuid),
  public.sportmap_group_photo_current(uuid,uuid,uuid), public.sportmap_group_photo_review_image(uuid,uuid),
  public.sportmap_group_photo_summary(uuid), public.sportmap_consent_group_photo(uuid,uuid,boolean),
  public.sportmap_group_photo_queue(), public.sportmap_review_group_photo(uuid,text), public.sportmap_report_group_photo(uuid,uuid,text)
  from public, anon, authenticated, service_role, sportmap_discovery_reader;
grant execute on function public.sportmap_group_photo_begin(uuid,uuid,uuid,text,uuid[],boolean),
  public.sportmap_group_photo_activate(uuid,uuid,uuid), public.sportmap_group_photo_remove(uuid,uuid),
  public.sportmap_group_photo_current(uuid,uuid,uuid), public.sportmap_group_photo_review_image(uuid,uuid) to service_role;
grant execute on function public.sportmap_group_photo_summary(uuid), public.sportmap_consent_group_photo(uuid,uuid,boolean),
  public.sportmap_group_photo_queue(), public.sportmap_review_group_photo(uuid,text), public.sportmap_report_group_photo(uuid,uuid,text) to authenticated;
