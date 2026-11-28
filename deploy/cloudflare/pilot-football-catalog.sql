-- Operator only. Apply after reviewing the HCA evidence in pilot-football-catalog.md.
begin;

insert into sportmap.venue_import_candidates (
  source_key, country_code, source_url, source_name, aliases, sport_ids, point, geometry_method,
  source_version, source_updated_at, extract_at, access_tag, locality, snapshot_hash
)
values (
  'osm:way/1036206953', 'VN', 'https://www.openstreetmap.org/way/1036206953',
  'Sân bóng đá HCA', '[]', array['football'],
  extensions.st_setsrid(extensions.st_makepoint(106.70322805,10.81218885),4326), 'bounds-center',
  2, '2023-10-09T07:46:47Z', '2026-11-04T21:21:03Z', 'unknown',
  '{"addr:province":"Hồ Chí Minh","addr:city":"Phường 12","addr:district":"Bình Thạnh","addr:street":"Chu Văn An"}',
  'c808f91dfc5b94f338d4beadb3f5ef6d7aee9e796f34938fae08cb4ea7e5e421'
)
on conflict (source_key) do nothing;

do $$
declare
  candidate sportmap.venue_import_candidates%rowtype;
  result text;
begin
  select * into strict candidate
  from sportmap.venue_import_candidates
  where source_key = 'osm:way/1036206953'
  for update;

  if candidate.snapshot_hash is distinct from 'c808f91dfc5b94f338d4beadb3f5ef6d7aee9e796f34938fae08cb4ea7e5e421'
    or candidate.sport_ids is distinct from array['football']
    or candidate.review_status not in ('pending', 'approved')
  then
    raise exception 'HCA source changed or was rejected. Review it again.';
  end if;

  if candidate.review_status = 'pending' then
    result := sportmap.review_venue_candidate(candidate.source_key, candidate.snapshot_hash, 'approve', jsonb_build_object(
      'name', 'Sân bóng đá Ngôi Sao HCA',
      'area', '324 Chu Văn An, Bình Thạnh',
      'city_id', 'ho-chi-minh-city',
      'longitude', 106.70322805,
      'latitude', 10.81218885,
      'operator', 'sportmap-pilot-bootstrap',
      'evidence_url', 'https://www.nhatot.com/kinh-nghiem/choi-gi-o-phuong-binh-thanh.html',
      'note', 'Đối chiếu địa chỉ và sân phục vụ nhóm khách qua nguồn công khai. Điểm giữa lấy từ hình học OSM đã đối chiếu với danh mục.',
      'aliases', jsonb_build_array('Sân bóng đá HCA', 'Sân bóng Ngôi Sao'),
      'public_access_confirmed', true
    ));
    if result is distinct from 'approved' then
      raise exception 'HCA venue review failed: %', result;
    end if;
  end if;

  if not exists (
    select from sportmap.venues v
    join sportmap.venue_sports vs on vs.venue_id = v.id and vs.sport_id = 'football'
    join sportmap.venue_public_sources source on source.venue_id = v.id and source.source_key = candidate.source_key
    where v.id = 'osm-way-1036206953' and v.is_public and v.city_id = 'ho-chi-minh-city'
  ) then
    raise exception 'HCA was hidden or changed. Review the current listing first.';
  end if;
end $$;

commit;
