insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sportmap-avatars', 'sportmap-avatars', false, 307200, array['image/png']);

create policy sportmap_avatar_processor_only on storage.objects
  as restrictive for all to anon, authenticated
  using (bucket_id <> 'sportmap-avatars')
  with check (bucket_id <> 'sportmap-avatars');

create table sportmap.avatar_uploads (
  object_id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  request_id uuid not null,
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  state text not null default 'pending' check (state in ('pending', 'active', 'retired')),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  unique (owner_id, request_id),
  check ((state = 'retired') = (retired_at is not null))
);
alter table sportmap.avatar_uploads enable row level security;
revoke all on sportmap.avatar_uploads from public, anon, authenticated, service_role, sportmap_discovery_reader;
create unique index avatar_active_owner on sportmap.avatar_uploads(owner_id) where state = 'active';
create unique index avatar_pending_owner on sportmap.avatar_uploads(owner_id) where state = 'pending';

create function public.sportmap_avatar_begin(actor uuid, request_key uuid, png_digest text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare row sportmap.avatar_uploads;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  -- Hold the account row until the reservation commits. A concurrent deletion then
  -- nulls the owner without losing the cleanup record.
  perform from auth.users where id = actor for key share;
  if not found then return jsonb_build_object('state', 'forbidden'); end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where owner_id = actor and state = 'pending' and created_at <= now() - interval '2 minutes';

  select * into row from sportmap.avatar_uploads where owner_id = actor and request_id = request_key;
  if found then
    if row.digest <> png_digest or row.state = 'retired' then
      return jsonb_build_object('state', 'conflict');
    end if;
    return jsonb_build_object('state', row.state, 'id', row.object_id);
  end if;
  if exists (select from sportmap.avatar_uploads where owner_id = actor and state = 'pending') then
    return jsonb_build_object('state', 'busy');
  end if;
  if (select count(*) from sportmap.avatar_uploads
      where owner_id = actor and created_at > now() - interval '20 minutes') >= 6 then
    return jsonb_build_object('state', 'limited');
  end if;
  insert into sportmap.avatar_uploads (owner_id, request_id, digest)
  values (actor, request_key, png_digest) returning * into row;
  return jsonb_build_object('state', row.state, 'id', row.object_id);
end $$;

create function public.sportmap_avatar_activate(actor uuid, object_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare row sportmap.avatar_uploads;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return false; end if;
  select * into row from sportmap.avatar_uploads where owner_id = actor and object_id = object_key for update;
  if not found then return false; end if;
  if row.state = 'active' then return true; end if;
  if row.state <> 'pending' or row.created_at <= now() - interval '2 minutes' then return false; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where owner_id = actor and state = 'active';
  update sportmap.avatar_uploads set state = 'active' where object_id = object_key;
  return true;
end $$;

create function public.sportmap_avatar_current(actor uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select object_id from sportmap.avatar_uploads where owner_id = actor and state = 'active'
$$;

create function public.sportmap_avatar_remove(actor uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where owner_id = actor and state in ('active', 'pending');
end $$;

create function sportmap.avatar_due(upload sportmap.avatar_uploads)
returns boolean language sql stable set search_path = '' as $$
  select upload.created_at <= now() - interval '20 minutes'
    and (upload.owner_id is null or upload.state <> 'active')
    and coalesce(upload.retired_at, upload.created_at) <= now() - interval '10 minutes'
$$;

create function public.sportmap_avatar_cleanup(removed uuid[] default null)
returns uuid[] language plpgsql security definer set search_path = '' as $$
begin
  if removed is not null then
    if cardinality(removed) > 20 then raise exception 'Avatar cleanup batch too large'; end if;
    delete from sportmap.avatar_uploads a where a.object_id = any(removed) and sportmap.avatar_due(a);
    return '{}'::uuid[];
  end if;
  return array(select a.object_id from sportmap.avatar_uploads a
    where sportmap.avatar_due(a) order by a.created_at, a.object_id limit 20);
end $$;

revoke all on function public.sportmap_avatar_begin(uuid,uuid,text), public.sportmap_avatar_activate(uuid,uuid),
  public.sportmap_avatar_current(uuid), public.sportmap_avatar_remove(uuid), public.sportmap_avatar_cleanup(uuid[])
  from public, anon, authenticated;
grant execute on function public.sportmap_avatar_begin(uuid,uuid,text), public.sportmap_avatar_activate(uuid,uuid),
  public.sportmap_avatar_current(uuid), public.sportmap_avatar_remove(uuid), public.sportmap_avatar_cleanup(uuid[])
  to service_role;
revoke all on function sportmap.avatar_due(sportmap.avatar_uploads) from public, anon, authenticated;
