-- Rollback default public avatar activation & restore revoke_avatar_sharing trigger.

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

create trigger revoke_avatar_sharing after update of visible, disclose_profile on sportmap.player_profiles
  for each row when ((old.visible and old.disclose_profile) and (not new.visible or not new.disclose_profile))
  execute function sportmap.revoke_avatar_sharing();

notify pgrst, 'reload schema';
