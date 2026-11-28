alter table sportmap.avatar_uploads
  add column media_slot smallint not null default 0 check (media_slot between 0 and 3);

-- Slot 0 is the existing avatar. One pending upload per owner and the
-- account-wide reservation quota still apply across all profile images.
drop index sportmap.avatar_active_owner;
create unique index avatar_active_owner_slot on sportmap.avatar_uploads(owner_id, media_slot) where state = 'active';

create function public.sportmap_avatar_begin(actor uuid, request_key uuid, png_digest text, media_slot integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  if media_slot is null or media_slot not between 0 and 3 then
    return jsonb_build_object('state', 'conflict');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return jsonb_build_object('state', 'forbidden'); end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where owner_id = actor and state = 'pending' and created_at <= now() - interval '2 minutes';

  select * into upload from sportmap.avatar_uploads where owner_id = actor and request_id = request_key;
  if found then
    if upload.digest <> png_digest or upload.state = 'retired' or upload.media_slot <> media_slot then
      return jsonb_build_object('state', 'conflict');
    end if;
    return jsonb_build_object('state', upload.state, 'id', upload.object_id);
  end if;
  if exists (select from sportmap.avatar_uploads where owner_id = actor and state = 'pending') then
    return jsonb_build_object('state', 'busy');
  end if;
  if (select count(*) from sportmap.avatar_uploads
      where owner_id = actor and created_at > now() - interval '20 minutes') >= 6 then
    return jsonb_build_object('state', 'limited');
  end if;
  insert into sportmap.avatar_uploads (owner_id, request_id, digest, media_slot)
  values (actor, request_key, png_digest, $4) returning * into upload;
  return jsonb_build_object('state', upload.state, 'id', upload.object_id);
end $$;

create or replace function public.sportmap_avatar_begin(actor uuid, request_key uuid, png_digest text)
returns jsonb language sql security definer set search_path = '' as $$
  select public.sportmap_avatar_begin(actor, request_key, png_digest, 0)
$$;

create or replace function public.sportmap_avatar_activate(actor uuid, object_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return false; end if;
  select * into upload from sportmap.avatar_uploads where owner_id = actor and object_id = object_key for update;
  if not found then return false; end if;
  if upload.state = 'active' then return true; end if;
  if upload.state <> 'pending' or upload.created_at <= now() - interval '2 minutes' then return false; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where owner_id = actor and media_slot = upload.media_slot and state = 'active';
  update sportmap.avatar_uploads set state = 'active' where object_id = object_key;
  return true;
end $$;

create function public.sportmap_avatar_current(actor uuid, media_slot integer)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.object_id from sportmap.avatar_uploads a where a.owner_id = actor and a.media_slot = $2 and a.state = 'active'
$$;

create or replace function public.sportmap_avatar_current(actor uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select public.sportmap_avatar_current(actor, 0)
$$;

create function public.sportmap_avatar_remove(actor uuid, media_slot integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return; end if;
  update sportmap.avatar_uploads a set state = 'retired', retired_at = now()
  where a.owner_id = actor and a.media_slot = $2 and a.state in ('active', 'pending');
end $$;

create or replace function public.sportmap_avatar_remove(actor uuid)
returns void language sql security definer set search_path = '' as $$
  select public.sportmap_avatar_remove(actor, 0)
$$;

revoke all on function public.sportmap_avatar_begin(uuid,uuid,text,integer),
  public.sportmap_avatar_current(uuid,integer), public.sportmap_avatar_remove(uuid,integer)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_avatar_begin(uuid,uuid,text,integer),
  public.sportmap_avatar_current(uuid,integer), public.sportmap_avatar_remove(uuid,integer)
  to service_role;
