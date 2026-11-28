-- Rollback Pickleball icon and auto-public game cover activation.

update sportmap.sports
set icon = '◈'
where id = 'pickleball' and icon = '🏓';

create or replace function public.sportmap_cover_activate(actor uuid, target_game text, object_key uuid)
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

notify pgrst, 'reload schema';
