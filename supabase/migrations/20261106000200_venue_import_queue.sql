-- Nationwide public-facility candidates are separate from playable/approved venues.
create table sportmap.venue_import_candidates (
  source_key text primary key check (source_key ~ '^osm:(node|way|relation)/[1-9][0-9]{0,18}$'),
  country_code text not null references sportmap.countries,
  source_url text not null,
  source_name text check (char_length(source_name)<=160),
  aliases jsonb not null check (jsonb_typeof(aliases)='array' and jsonb_array_length(aliases)<=12),
  sport_ids text[] not null check (cardinality(sport_ids) between 1 and 9),
  point extensions.geometry(Point,4326) not null,
  geometry_method text not null check (geometry_method in ('point','bounds-center')),
  source_version bigint not null check (source_version>0),
  source_updated_at timestamptz not null,
  extract_at timestamptz not null,
  licence text not null default 'ODbL-1.0' check (licence='ODbL-1.0'),
  access_tag text not null,
  branch text,
  locality jsonb not null check (jsonb_typeof(locality)='object'),
  snapshot_hash text not null check (snapshot_hash ~ '^[0-9a-f]{64}$'),
  review_status text not null default 'pending' check (review_status in ('pending','rejected')),
  review_note text not null default '' check (char_length(review_note)<=500),
  first_seen_at timestamptz not null default clock_timestamp(),
  last_seen_at timestamptz not null default clock_timestamp(),
  check (source_url='https://www.openstreetmap.org/' || substr(source_key,5)),
  check (access_tag not in ('private','no','military'))
);
alter table sportmap.venue_import_candidates enable row level security;
revoke all on sportmap.venue_import_candidates from public,anon,authenticated,sportmap_discovery_reader;
create index venue_import_review_idx on sportmap.venue_import_candidates(country_code,review_status);
create index venue_import_point_idx on sportmap.venue_import_candidates using gist(point);
