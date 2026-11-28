-- Run as the operator in the dedicated pilot project, after migrations.
-- One reviewed public facility, sourced from the November 4, 2026 Vietnam OSM extract.
-- No demo accounts, games, messages or sample venues.
begin;

insert into sportmap.cities (id,name_vi,name_en,time_zone,currency,center,bounds,country_code)
values ('ho-chi-minh-city','TP. Hồ Chí Minh','Ho Chi Minh City','Asia/Ho_Chi_Minh','VND',
  extensions.st_setsrid(extensions.st_makepoint(106.719,10.785),4326),
  extensions.st_makeenvelope(106.64,10.69,106.80,10.87,4326),'VN')
on conflict (id) do nothing;

insert into sportmap.venue_import_candidates (
  source_key,country_code,source_url,source_name,aliases,sport_ids,point,geometry_method,
  source_version,source_updated_at,extract_at,access_tag,locality,snapshot_hash
)
values (
  'osm:node/11754636541','VN','https://www.openstreetmap.org/node/11754636541',
  'CLB Cầu Lông Hoàng Văn Thụ','[]',array['badminton'],
  extensions.st_setsrid(extensions.st_makepoint(106.6700708,10.8002755),4326),'point',
  2,'2024-04-20T18:04:12Z','2026-11-04T21:21:03Z','customers',
  '{"addr:city":"Ho Chi Minh City","addr:street":"Hoàng Văn Thụ","addr:district":"Phú Nhuận","addr:province":"Hồ Chí Minh"}',
  '3b8ed3fdd69ce20a1183a6c7bb6cc6f75acb1413752b6afdb1b835f90f13bd8d'
)
on conflict (source_key) do nothing;

do $$
declare candidate sportmap.venue_import_candidates%rowtype; result text;
begin
  select * into candidate from sportmap.venue_import_candidates
  where source_key='osm:node/11754636541' for update;
  if candidate.review_status='rejected'
    or candidate.snapshot_hash is distinct from '3b8ed3fdd69ce20a1183a6c7bb6cc6f75acb1413752b6afdb1b835f90f13bd8d'
  then raise exception 'Pilot source changed or was rejected. Review the current source first.'; end if;

  if candidate.review_status='approved' then
    if not exists (select from sportmap.venues where id=candidate.venue_id and is_public) then
      raise exception 'Pilot venue is hidden. Review it before continuing.';
    end if;
  else
    result := sportmap.review_venue_candidate(candidate.source_key,candidate.snapshot_hash,'approve',jsonb_build_object(
      'name','Sân cầu lông Hoàng Văn Thụ','area','202B Hoàng Văn Thụ, Đức Nhuận',
      'city_id','ho-chi-minh-city','longitude',106.6700708,'latitude',10.8002755,
      'operator','sportmap-pilot-bootstrap','evidence_url','https://www.alobo.vn/dat-san-the-b-hoang-van-thu/',
      'note','Đối chiếu địa chỉ và tiếp cận cho khách qua ALOBO. Điểm sân từ bản trích xuất OSM đã duyệt.',
      'aliases',jsonb_build_array('CLB Cầu Lông Hoàng Văn Thụ'),'public_access_confirmed',true
    ));
    if result is distinct from 'approved' then
      raise exception 'Pilot source could not be approved. Review source freshness and location.';
    end if;
  end if;
end $$;

update sportmap.countries set game_creation_enabled=true,player_discovery_enabled=true,
  core_features_enabled=true,waitlist_enabled=true,reschedule_enabled=true,game_inbox_enabled=true,
  game_chat_enabled=true,safety_reports_enabled=true
where code='VN';

commit;
