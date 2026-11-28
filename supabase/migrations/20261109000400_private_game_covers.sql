alter table sportmap.avatar_uploads
  drop constraint avatar_uploads_media_slot_check,
  add column game_id text references sportmap.games(id) on delete set null,
  add column cover_consent_at timestamptz,
  add check (
    (media_slot between 0 and 3 and game_id is null and cover_consent_at is null)
    or (media_slot = 4 and cover_consent_at is not null and (game_id is not null or state = 'retired'))
  );

drop index sportmap.avatar_active_owner_slot;
create unique index avatar_active_owner_slot on sportmap.avatar_uploads(owner_id, media_slot)
  where state = 'active' and media_slot < 4;
create unique index game_cover_active on sportmap.avatar_uploads(game_id) where state = 'active' and media_slot = 4;
create index game_cover_game on sportmap.avatar_uploads(game_id) where game_id is not null;

-- One normalized 512×288 PNG needs at most this many bytes, even for a noisy raster.
update storage.buckets set file_size_limit = 614400 where id = 'sportmap-avatars';

-- Writes lock the game, the same boundary used by cancellation and reschedule.
-- Remove can still release an existing cover after the venue goes private.
create function sportmap.lock_game_cover(actor uuid, target_game text, require_visible boolean)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform from sportmap.games g where g.id = target_game and g.host_user_id = actor
    and (not require_visible or (g.status = 'open' and g.starts_at > now()
      and exists (select from sportmap.venues v where v.id = g.venue_id and v.is_public)))
    for update of g;
  return found;
end $$;

-- Keep the existing account-wide lease and quota shared with profile media.
create function sportmap.begin_media_upload(actor uuid, request_key uuid, png_digest text, slot integer, target_game text)
returns jsonb language plpgsql set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return jsonb_build_object('state', 'forbidden'); end if;
  if slot = 4 and not sportmap.lock_game_cover(actor, target_game, true) then
    return jsonb_build_object('state', 'unavailable');
  end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where owner_id = actor and state = 'pending' and created_at <= now() - interval '2 minutes';

  select * into upload from sportmap.avatar_uploads where owner_id = actor and request_id = request_key;
  if found then
    if upload.digest <> png_digest or upload.state = 'retired' or upload.media_slot <> slot
      or upload.game_id is distinct from target_game then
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
  insert into sportmap.avatar_uploads (owner_id, request_id, digest, media_slot, game_id, cover_consent_at)
  values (actor, request_key, png_digest, slot, target_game, case when slot = 4 then now() end)
  returning * into upload;
  return jsonb_build_object('state', upload.state, 'id', upload.object_id);
end $$;

create or replace function public.sportmap_avatar_begin(actor uuid, request_key uuid, png_digest text, media_slot integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if media_slot is null or media_slot not between 0 and 3 then
    return jsonb_build_object('state', 'conflict');
  end if;
  return sportmap.begin_media_upload(actor, request_key, png_digest, media_slot, null);
end $$;

create function public.sportmap_cover_begin(actor uuid, request_key uuid, png_digest text, target_game text, consent boolean)
returns jsonb language sql security definer set search_path = '' as $$
  select case when consent then sportmap.begin_media_upload(actor, request_key, png_digest, 4, target_game)
    else jsonb_build_object('state', 'unavailable') end
$$;

create or replace function public.sportmap_avatar_activate(actor uuid, object_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 374981));
  perform from auth.users where id = actor for key share;
  if not found then return false; end if;
  select * into upload from sportmap.avatar_uploads where owner_id = actor and object_id = object_key
    and media_slot between 0 and 3 for update;
  if not found then return false; end if;
  if upload.state = 'active' then return true; end if;
  if upload.state <> 'pending' or upload.created_at <= now() - interval '2 minutes' then return false; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where owner_id = actor and media_slot = upload.media_slot and state = 'active';
  update sportmap.avatar_uploads set state = 'active' where object_id = object_key;
  return true;
end $$;

create function public.sportmap_cover_activate(actor uuid, target_game text, object_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare upload sportmap.avatar_uploads;
begin
  perform from auth.users where id = actor for key share;
  if not found or not sportmap.lock_game_cover(actor, target_game, true) then return false; end if;
  select * into upload from sportmap.avatar_uploads where owner_id = actor and object_id = object_key
    and game_id = target_game and media_slot = 4 for update;
  if not found then return false; end if;
  if upload.state = 'active' then return true; end if;
  if upload.state <> 'pending' or upload.created_at <= now() - interval '2 minutes' then return false; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where game_id = target_game and media_slot = 4 and state = 'active';
  update sportmap.avatar_uploads set state = 'active' where object_id = object_key;
  return true;
end $$;

create function public.sportmap_cover_current(actor uuid, target_game text)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.object_id
  from sportmap.avatar_uploads a
  join sportmap.games g on g.id = a.game_id and g.host_user_id = a.owner_id
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  where g.id = target_game and g.status = 'open' and g.starts_at > now()
    and a.media_slot = 4 and a.state = 'active' and actor is not null
    and (actor = g.host_user_id or (
      exists (select from sportmap.participations p where p.game_id = g.id and p.player_id = actor and p.status = 'confirmed')
      and not exists (
        select from sportmap.player_invites i where i.status = 'blocked'
          and least(i.sender_id,i.recipient_id) = least(actor,g.host_user_id)
          and greatest(i.sender_id,i.recipient_id) = greatest(actor,g.host_user_id)
      )
    ))
$$;

create function public.sportmap_has_game_cover(target_game text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.sportmap_cover_current((select auth.uid()), target_game) is not null
$$;

create function public.sportmap_cover_remove(actor uuid, target_game text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not sportmap.lock_game_cover(actor, target_game, false) then return; end if;
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where game_id = target_game and owner_id = actor and media_slot = 4 and state in ('active', 'pending');
end $$;

create function sportmap.retire_game_cover()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or new.status <> 'open' or new.host_user_id is distinct from old.host_user_id then
    update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where game_id = old.id and media_slot = 4 and state in ('active', 'pending');
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger retire_game_cover before delete or update of status, host_user_id on sportmap.games
  for each row execute function sportmap.retire_game_cover();

create or replace function public.sportmap_avatar_cleanup(removed uuid[] default null)
returns uuid[] language plpgsql security definer set search_path = '' as $$
begin
  if removed is not null then
    if cardinality(removed) > 20 then raise exception 'Media cleanup batch too large'; end if;
    delete from sportmap.avatar_uploads a where a.object_id = any(removed) and sportmap.avatar_due(a);
    return '{}'::uuid[];
  end if;
  -- Finished games may never be explicitly marked complete by the host.
  with elapsed as (
    select a.object_id from sportmap.avatar_uploads a join sportmap.games g on g.id = a.game_id
    where a.media_slot = 4 and a.state = 'active' and g.starts_at <= now() - interval '1 day'
    order by g.starts_at, a.object_id limit 20 for update of a skip locked
  )
  update sportmap.avatar_uploads a set state = 'retired', retired_at = now()
  from elapsed where a.object_id = elapsed.object_id;
  return array(select a.object_id from sportmap.avatar_uploads a
    where sportmap.avatar_due(a) order by a.created_at, a.object_id limit 20);
end $$;

revoke all on function sportmap.lock_game_cover(uuid,text,boolean), sportmap.begin_media_upload(uuid,uuid,text,integer,text),
  sportmap.retire_game_cover(), public.sportmap_cover_begin(uuid,uuid,text,text,boolean),
  public.sportmap_cover_activate(uuid,text,uuid), public.sportmap_cover_current(uuid,text),
  public.sportmap_cover_remove(uuid,text), public.sportmap_has_game_cover(text)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_cover_begin(uuid,uuid,text,text,boolean),
  public.sportmap_cover_activate(uuid,text,uuid), public.sportmap_cover_current(uuid,text),
  public.sportmap_cover_remove(uuid,text) to service_role;
grant execute on function public.sportmap_has_game_cover(text) to authenticated;
