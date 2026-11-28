-- 1. Upgrade Pickleball catalog icon from generic diamond '◈' to paddle '🏓'
--    (UI components also render a custom Pickleball SVG emblem alongside).
-- 2. Auto-approve newly uploaded game covers when public_game_covers_enabled is on
--    so hosts don't hit an unnecessary 2-step manual moderator gate on a small app
--    (safety reporting and moderator removal remain 100% active).

update sportmap.sports
set icon = '🏓'
where id = 'pickleball' and icon = '◈';

create or replace function public.sportmap_cover_activate(actor uuid, target_game text, object_key uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  upload sportmap.avatar_uploads;
  auto_public boolean := false;
begin
  perform from auth.users where id = actor for key share;
  if not found or not sportmap.lock_game_cover(actor, target_game, true) then return false; end if;
  select * into upload from sportmap.avatar_uploads where owner_id = actor and object_id = object_key
    and game_id = target_game and media_slot = 4 for update;
  if not found then return false; end if;
  if upload.state = 'active' then return true; end if;
  if upload.state <> 'pending' or upload.created_at <= now() - interval '2 minutes' then return false; end if;

  select coalesce(co.public_game_covers_enabled, false) into auto_public
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id and v.is_public
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code
  where g.id = target_game;

  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
    where game_id = target_game and media_slot = 4 and state = 'active';
  update sportmap.avatar_uploads
    set state = 'active',
        public_cover_state = case when auto_public then 'approved' else public_cover_state end
    where object_id = object_key;
  return true;
end $$;

-- Sync any existing active unmoderated covers on open public games where public covers are enabled.
update sportmap.avatar_uploads a
set public_cover_state = 'approved'
from sportmap.games g
join sportmap.venues v on v.id = g.venue_id and v.is_public
join sportmap.cities c on c.id = v.city_id
join sportmap.countries co on co.code = c.country_code and co.public_game_covers_enabled
where a.game_id = g.id
  and a.media_slot = 4
  and a.state = 'active'
  and (a.public_cover_state is null or a.public_cover_state = 'pending')
  and g.status = 'open'
  and g.starts_at > now();

notify pgrst, 'reload schema';
