-- Operator intake only. Run after reviewing the pilot swimming evidence.
begin;

insert into sportmap.venue_import_candidates (
  source_key, country_code, source_url, source_name, aliases, sport_ids, point,
  geometry_method, source_version, source_updated_at, extract_at, access_tag, locality, snapshot_hash
) values (
  'osm:way/473190329', 'VN', 'https://www.openstreetmap.org/way/473190329',
  'Hồ Bơi Yết Kiêu', '[]', array['swimming'],
  extensions.st_setsrid(extensions.st_makepoint(106.7064955,10.790660599999999),4326),
  'bounds-center', 2, '2024-03-25T02:02:34Z', '2026-11-04T21:21:03Z', 'unknown', '{}',
  '47b4c1c49e0bd5c4c85396233c4ca85e8eb5b40ca9a5f6ac48513b9546a4a2a8'
) on conflict (source_key) do nothing;

do $$
begin
  if not exists (
    select from sportmap.venue_import_candidates
    where source_key='osm:way/473190329'
      and snapshot_hash='47b4c1c49e0bd5c4c85396233c4ca85e8eb5b40ca9a5f6ac48513b9546a4a2a8'
      and review_status='pending' and venue_id is null
  ) then
    raise exception 'Yết Kiêu candidate changed or was reviewed. Recheck the source.';
  end if;
end $$;

commit;
