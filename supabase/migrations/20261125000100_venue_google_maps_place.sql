-- Add optional verified Google Maps Place CID (unsigned 64-bit decimal) so opening a venue
-- jumps directly to its real Google Maps place card (name, photos, reviews, hours) on mobile & desktop.
alter table sportmap.venues
  add column if not exists google_maps_cid text
  check (google_maps_cid is null or google_maps_cid ~ '^[1-9][0-9]{0,20}$');

create index if not exists venues_google_maps_cid_idx
  on sportmap.venues (google_maps_cid)
  where google_maps_cid is not null;

create or replace function sportmap.public_game_facts(target_game text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'address', v.area,
    'sport_name', s.name_vi,
    'has_host', g.host_user_id is not null,
    'location_kind', coalesce(v.session_kind, 'catalog'),
    'location_point', jsonb_build_object('lng', extensions.st_x(v.point), 'lat', extensions.st_y(v.point)),
    'capacity', sportmap.session_capacity_facts(g.id)
  ) || case
    when v.google_maps_cid is not null then jsonb_build_object('google_maps_cid', v.google_maps_cid)
    else '{}'::jsonb
  end
  from sportmap.games g
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.sports s on s.id = g.sport_id
  where g.id = target_game and exists (select from sportmap.public_game(target_game))
$$;

notify pgrst, 'reload schema';
