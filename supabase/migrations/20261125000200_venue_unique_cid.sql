-- Prevent duplicate Google Maps Place CIDs across public catalog venues.
-- Replaces the earlier non-unique partial index with a unique partial index.
drop index if exists sportmap.venues_google_maps_cid_idx;
create unique index if not exists venues_google_maps_cid_uidx
  on sportmap.venues (google_maps_cid)
  where google_maps_cid is not null;
