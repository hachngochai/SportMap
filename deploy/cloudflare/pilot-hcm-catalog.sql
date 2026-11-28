-- Operator-only catalog data. Review evidence before applying to hosted staging.
-- OSM Vietnam extract 2026-11-04. Each JSON line pairs one geometry with a public venue listing.
begin;

create temporary table reviewed_hcm_venues on commit drop as
select * from jsonb_to_recordset($catalog$[
{"source_key":"osm:node/9586881865","source_url":"https://www.openstreetmap.org/node/9586881865","source_name":"Câu Lạc Bộ Cầu Lông T793","aliases":[],"sport_ids":["badminton"],"longitude":106.6985988,"latitude":10.7471263,"geometry_method":"point","source_version":1,"source_updated_at":"2022-03-18T02:31:21.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"unknown","branch":null,"locality":{},"snapshot_hash":"f2c86b170c92c3ac1f84519ab526c1dee0b1abdd0ed49a18fe28ce911815c664","verified_name":"Sân cầu lông T793","verified_area":"Hẻm 793 Trần Xuân Soạn, Tân Hưng","evidence_url":"https://tuanviet.vn/danh-sach-san-cau-long-quan-7"},
{"source_key":"osm:way/1219278791","source_url":"https://www.openstreetmap.org/way/1219278791","source_name":"Sân bóng Chảo Lửa","aliases":[],"sport_ids":["football"],"longitude":106.65568765,"latitude":10.8066361,"geometry_method":"bounds-center","source_version":2,"source_updated_at":"2024-11-18T07:43:36.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"unknown","branch":null,"locality":{},"snapshot_hash":"8f1312b4828d18f7756efd22eb4ab12ac31f9ab2fcf9ec5bafd9732e52609de4","verified_name":"Sân bóng Chảo Lửa","verified_area":"30 Phan Thúc Duyện, Tân Bình","evidence_url":"https://sanchaolua.com/"},
{"source_key":"osm:node/12497844578","source_url":"https://www.openstreetmap.org/node/12497844578","source_name":"Sân Pickleball Thành Thái","aliases":[],"sport_ids":["pickleball"],"longitude":106.6655597,"latitude":10.768478,"geometry_method":"point","source_version":1,"source_updated_at":"2025-01-13T10:46:29.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"unknown","branch":null,"locality":{},"snapshot_hash":"38df16779aa46928dc9a618ea34c06688c71530d7eb6e75f672664409683b293","verified_name":"Sân pickleball Thành Thái","verified_area":"Đường Thành Thái, Quận 10","evidence_url":"https://sanbong.vn/ho-chi-minh-dat-san-pickleball"},
{"source_key":"osm:node/12497854425","source_url":"https://www.openstreetmap.org/node/12497854425","source_name":"Lan Anh Pickleball","aliases":[],"sport_ids":["pickleball"],"longitude":106.6780456,"latitude":10.778715,"geometry_method":"point","source_version":1,"source_updated_at":"2025-01-13T10:44:52.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"unknown","branch":null,"locality":{},"snapshot_hash":"12128045fa68cd1b3b3ec1e10d56b0e1a41f9cdc46b16ad1a139ef2d8510e5eb","verified_name":"Sân pickleball Lan Anh","verified_area":"291 Cách Mạng Tháng Tám, Quận 10","evidence_url":"https://pickleballplus.vn/tim-kiem-san/thanh-pho-ho-chi-minh-it1400"},
{"source_key":"osm:node/12497865800","source_url":"https://www.openstreetmap.org/node/12497865800","source_name":"CLB Pickleball Ho Xuan Huong","aliases":[],"sport_ids":["pickleball"],"longitude":106.6875875,"latitude":10.7775068,"geometry_method":"point","source_version":1,"source_updated_at":"2025-01-13T10:45:43.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"unknown","branch":null,"locality":{},"snapshot_hash":"adf4d86b1d60006e2c6ae99aa6664fd35fea5a49a944257833ee7d6e1502a681","verified_name":"CLB pickleball Hồ Xuân Hương","verified_area":"2 Hồ Xuân Hương, Quận 3","evidence_url":"https://pickleballplus.vn/tim-kiem-san/thanh-pho-ho-chi-minh-it1400"},
{"source_key":"osm:way/1350606489","source_url":"https://www.openstreetmap.org/way/1350606489","source_name":"Liber Pickleball","aliases":[],"sport_ids":["pickleball"],"longitude":106.6972216,"latitude":10.83241875,"geometry_method":"bounds-center","source_version":1,"source_updated_at":"2025-01-12T06:17:08.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"yes","branch":null,"locality":{},"snapshot_hash":"d576ef6daed4bafdf48cc4485c211859186705c2d75fc517f169856d0fa96437","verified_name":"Liber Pickleball","verified_area":"235/50/31 Đặng Thùy Trâm, Bình Thạnh","evidence_url":"https://pickleballplus.vn/tim-kiem-san/thanh-pho-ho-chi-minh-it1400"},
{"source_key":"osm:way/1350606729","source_url":"https://www.openstreetmap.org/way/1350606729","source_name":"Pickleball 426","aliases":[],"sport_ids":["pickleball"],"longitude":106.7076706,"latitude":10.8267479,"geometry_method":"bounds-center","source_version":3,"source_updated_at":"2025-01-12T17:41:04.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"yes","branch":null,"locality":{"addr:province":"Thành phố Hồ Chí Minh","addr:city":"Phường 13","addr:district":"Quận Bình Thạnh","addr:street":"Bình LợiB0Bìn0Bì0"},"snapshot_hash":"68488031669e5343a236fa3cffb5c642a98960ebdcd4896f15eceb52357fde44","verified_name":"Pickleball 426","verified_area":"Hẻm 16 Bình Lợi, Bình Thạnh","evidence_url":"https://pickleballplus.vn/tim-kiem-san/thanh-pho-ho-chi-minh-it1400"},
{"source_key":"osm:way/57889616","source_url":"https://www.openstreetmap.org/way/57889616","source_name":"Hồ bơi Rạch Miễu","aliases":[],"sport_ids":["swimming"],"longitude":106.68784185000001,"latitude":10.795838499999999,"geometry_method":"bounds-center","source_version":6,"source_updated_at":"2023-10-19T15:56:05.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"unknown","branch":null,"locality":{},"snapshot_hash":"19187c0d7d59274a29123ebea47adcde4efca00bd9e8f955d1c4ca25eb93df4c","verified_name":"Hồ bơi Rạch Miễu","verified_area":"1 Hoa Phượng, Phú Nhuận","evidence_url":"https://top7vietnam.com/dia-diem/review-ho-boi-rach-mieu-q-phu-nhuan-tphcm/"},
{"source_key":"osm:way/192512374","source_url":"https://www.openstreetmap.org/way/192512374","source_name":"Van Thanh Swimming pool","aliases":[],"sport_ids":["swimming"],"longitude":106.71449344999999,"latitude":10.7977879,"geometry_method":"bounds-center","source_version":3,"source_updated_at":"2017-03-09T00:36:53.000Z","extract_at":"2026-11-04T21:21:03.000Z","access_tag":"customers","branch":null,"locality":{},"snapshot_hash":"26f46c65a1c3faac50dbaad833bcd65d1d489348e6fe935183989dfc76d3e033","verified_name":"Hồ bơi Văn Thánh","verified_area":"48/10 Điện Biên Phủ, Bình Thạnh","evidence_url":"https://bazaarvietnam.vn/khu-du-lich-van-thanh-co-gi-choi/"}
]$catalog$::jsonb) as item(
  source_key text, source_url text, source_name text, aliases jsonb, sport_ids text[],
  longitude float8, latitude float8, geometry_method text, source_version bigint,
  source_updated_at timestamptz, extract_at timestamptz, access_tag text, branch text,
  locality jsonb, snapshot_hash text, verified_name text, verified_area text, evidence_url text
);

insert into sportmap.venue_import_candidates (
  source_key, country_code, source_url, source_name, aliases, sport_ids, point, geometry_method,
  source_version, source_updated_at, extract_at, access_tag, branch, locality, snapshot_hash
)
select source_key, 'VN', source_url, source_name, aliases, sport_ids,
  extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326), geometry_method,
  source_version, source_updated_at, extract_at, access_tag, branch, locality, snapshot_hash
from reviewed_hcm_venues
on conflict (source_key) do nothing;

do $review$
declare
  item record;
  result text;
begin
  for item in select r.*, c.review_status, c.venue_id, c.snapshot_hash as current_hash, c.point
    from reviewed_hcm_venues r join sportmap.venue_import_candidates c using(source_key)
    order by r.source_key
    for update of c
  loop
    if item.snapshot_hash is distinct from item.current_hash or item.review_status not in ('pending','approved') then
      raise exception 'Source changed or was rejected: %', item.source_key;
    end if;
    if item.review_status = 'pending' then
      if exists (
        select from sportmap.venues v join sportmap.venue_sports vs on vs.venue_id=v.id
        where v.is_public and vs.sport_id=any(item.sport_ids)
          and v.id is distinct from item.venue_id
          and extensions.st_dwithin(v.point::extensions.geography,item.point::extensions.geography,25)
      ) then
        raise exception 'Check nearby venue before promoting %', item.source_key;
      end if;
      result := sportmap.review_venue_candidate(item.source_key,item.snapshot_hash,'approve',jsonb_build_object(
        'name',item.verified_name,'area',item.verified_area,'city_id','ho-chi-minh-city',
        'longitude',item.longitude,'latitude',item.latitude,'operator','sportmap-pilot-hcm',
        'evidence_url',item.evidence_url,'public_access_confirmed',true,
        'aliases',case when lower(item.verified_name)=lower(item.source_name) then item.aliases
          else jsonb_build_array(item.source_name) end,
        'note','Đối chiếu tên, môn và địa chỉ từ nguồn công khai. Điểm ghim lấy từ OpenStreetMap.'
      ));
      if result is distinct from 'approved' then
        raise exception 'Venue review failed: % %', item.source_key, result;
      end if;
    end if;
    if not exists (
      select from sportmap.venue_public_sources p join sportmap.venues v on v.id=p.venue_id
      where p.source_key=item.source_key and v.is_public and v.city_id='ho-chi-minh-city'
    ) then
      raise exception 'Expected a public venue for %', item.source_key;
    end if;
  end loop;
end
$review$;

select count(*)::int as verified_venues from reviewed_hcm_venues;
commit;
