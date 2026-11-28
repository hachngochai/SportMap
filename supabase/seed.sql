-- Local development only. These venues and games are illustrative.
update sportmap.countries set game_creation_enabled = true, waitlist_enabled = true, reschedule_enabled = true, game_inbox_enabled = true, player_discovery_enabled = true where code = 'VN';
insert into sportmap.cities (id, name_vi, name_en, time_zone, currency, center, bounds, country_code)
values ('ho-chi-minh-city', 'TP. Hồ Chí Minh', 'Ho Chi Minh City', 'Asia/Ho_Chi_Minh', 'VND',
  extensions.st_setsrid(extensions.st_makepoint(106.719, 10.785), 4326),
  extensions.st_makeenvelope(106.64, 10.69, 106.80, 10.87, 4326), 'VN')
on conflict (id) do nothing;

insert into sportmap.cities (id, name_vi, name_en, time_zone, currency, center, bounds, country_code)
select id, name_vi, name_en, 'Asia/Ho_Chi_Minh', 'VND',
  extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326),
  extensions.st_makeenvelope(lng - 0.10, lat - 0.10, lng + 0.10, lat + 0.10, 4326), 'VN'
from (values
  ('ha-noi', 'Hà Nội', 'Hanoi', 105.824, 21.031),
  ('da-nang', 'Đà Nẵng', 'Da Nang', 108.223, 16.058),
  ('can-tho', 'Cần Thơ', 'Can Tho', 105.783, 10.034)
) entry(id, name_vi, name_en, lng, lat)
on conflict (id) do nothing;

insert into sportmap.venues (id, city_id, name, area, point, is_public)
select entry.id, 'ho-chi-minh-city', entry.name, entry.area,
  extensions.st_setsrid(extensions.st_makepoint(entry.lng, entry.lat), 4326), true
from (values
  ('sample-thao-dien', 'Sân mẫu Thảo Điền', 'Thảo Điền', 106.735, 10.805),
  ('sample-an-phu', 'Sân mẫu An Phú', 'An Phú', 106.750, 10.802),
  ('sample-binh-thanh', 'Sân mẫu Bình Thạnh', 'Bình Thạnh', 106.715, 10.809),
  ('sample-central', 'Sân mẫu Bến Thành', 'Bến Thành', 106.694, 10.774),
  ('sample-south', 'Sân mẫu Tân Phong', 'Quận 7', 106.705, 10.731)
) entry(id, name, area, lng, lat)
on conflict (id) do nothing;

insert into sportmap.venues (id, city_id, name, area, point, is_public)
select 'sample-venue-' || id, id, 'Sân mẫu', name_vi, center, true
from sportmap.cities where id in ('ha-noi', 'da-nang', 'can-tho')
on conflict (id) do nothing;

insert into sportmap.venues (id, city_id, name, area, point, is_public)
select entry.id, entry.city_id, entry.name, entry.area,
  extensions.st_setsrid(extensions.st_makepoint(entry.lng, entry.lat), 4326), true
from (values
  ('sample-basketball', 'ho-chi-minh-city', 'Sân bóng rổ mẫu', 'Bình Thạnh', 106.711, 10.812),
  ('sample-tennis', 'ha-noi', 'Sân tennis mẫu', 'Hà Nội', 105.82, 21.033),
  ('sample-running', 'da-nang', 'Điểm hẹn chạy bộ mẫu', 'Đà Nẵng', 108.226, 16.062),
  ('sample-cycling', 'can-tho', 'Điểm hẹn đạp xe mẫu', 'Cần Thơ', 105.787, 10.035),
  ('sample-billiards', 'ho-chi-minh-city', 'CLB bi-a mẫu', 'Bình Thạnh', 106.713, 10.807),
  ('sample-swimming', 'ha-noi', 'Hồ bơi mẫu', 'Hà Nội', 105.826, 21.03)
) entry(id, city_id, name, area, lng, lat)
on conflict (id) do nothing;

insert into sportmap.venue_sports (venue_id, sport_id) values
  ('sample-thao-dien', 'badminton'),
  ('sample-thao-dien', 'pickleball'),
  ('sample-an-phu', 'pickleball'),
  ('sample-binh-thanh', 'football'),
  ('sample-central', 'badminton'),
  ('sample-south', 'football'),
  ('sample-venue-ha-noi', 'football'),
  ('sample-venue-ha-noi', 'badminton'),
  ('sample-venue-da-nang', 'football'),
  ('sample-venue-da-nang', 'badminton'),
  ('sample-venue-can-tho', 'pickleball'),
  ('sample-basketball', 'basketball'),
  ('sample-tennis', 'tennis'),
  ('sample-running', 'running'),
  ('sample-cycling', 'cycling'),
  ('sample-swimming', 'swimming'),
  ('sample-billiards', 'billiards')
on conflict (venue_id, sport_id) do nothing;

insert into sportmap.games (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status)
values
  ('sample-ha-noi', 'football', 'sample-venue-ha-noi', 'Bóng đá sân 5 giao lưu', 'Social five-a-side', now() + interval '4 hours', 2, 'all', 0, 'open'),
  ('sample-da-nang', 'badminton', 'sample-venue-da-nang', 'Cầu lông đôi giao lưu', 'Social badminton doubles', now() + interval '6 hours', 2, 'all', 0, 'open'),
  ('sample-can-tho', 'pickleball', 'sample-venue-can-tho', 'Pickleball đổi cặp', 'Rotating pickleball doubles', now() + interval '8 hours', 3, 'all', 0, 'open'),
  ('sample-badminton', 'badminton', 'sample-thao-dien', 'Kèo mẫu cầu lông đôi', 'Sample badminton doubles', now() + interval '1 hour', 2, 'intermediate', 0, 'open'),
  ('sample-football', 'football', 'sample-binh-thanh', 'Kèo mẫu bóng đá sân 5', 'Sample five-a-side game', now() + interval '2 hours', 1, 'all', 0, 'open'),
  ('sample-pickleball', 'pickleball', 'sample-an-phu', 'Kèo mẫu pickleball social', 'Sample pickleball social', now() + interval '3 hours', 4, 'beginner', 0, 'open'),
  ('sample-pickleball-doubles', 'pickleball', 'sample-thao-dien', 'Kèo mẫu pickleball đổi cặp', 'Sample rotating doubles', now() + interval '19 hours', 3, 'all', 0, 'open')
on conflict (id) do update set starts_at = excluded.starts_at;

-- Only the local pilot opts into chat and reports.
update sportmap.countries set game_chat_enabled = true, safety_reports_enabled = true where code = 'VN';

update sportmap.countries set core_features_enabled = true where code = 'VN';

-- The radar pilot is opt-in per account and enabled only in this local catalog region.
update sportmap.cities set ready_radar_enabled = true where id = 'ho-chi-minh-city' and country_code = 'VN';
