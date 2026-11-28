create schema sportmap;
revoke all on schema sportmap from public;

create table sportmap.cities (
  id text primary key,
  name_vi text not null,
  name_en text not null,
  time_zone text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  center extensions.geometry(Point, 4326) not null,
  bounds extensions.geometry(Polygon, 4326) not null
);

create table sportmap.sports (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 64),
  name_vi text not null,
  name_en text not null,
  icon text not null check (icon in ('football', 'badminton', 'pickleball')),
  color text not null check (color in ('green', 'orange', 'blue')),
  min_players integer not null check (min_players >= 1),
  max_players integer not null check (max_players >= min_players),
  formats jsonb not null default '[]' check (jsonb_typeof(formats) = 'array'),
  skill_levels jsonb not null default '[]' check (jsonb_typeof(skill_levels) = 'array'),
  sort_order integer not null default 0
);

create table sportmap.venues (
  id text primary key,
  city_id text not null references sportmap.cities,
  name text not null,
  area text not null,
  point extensions.geometry(Point, 4326) not null,
  is_public boolean not null default false
);

create index venues_public_geometry_idx on sportmap.venues using gist (point) where is_public;
create index venues_public_geography_idx on sportmap.venues using gist ((point::extensions.geography)) where is_public;
create index venues_city_idx on sportmap.venues (city_id);

create table sportmap.games (
  id text primary key,
  sport_id text not null references sportmap.sports,
  venue_id text not null references sportmap.venues,
  title_vi text not null,
  title_en text not null,
  starts_at timestamptz not null,
  open_slots integer not null check (open_slots >= 0),
  level text not null check (level in ('beginner', 'intermediate', 'all')),
  fee_minor integer not null check (fee_minor >= 0),
  status text not null default 'draft' check (status in ('draft', 'open', 'closed', 'cancelled'))
);

create index games_open_venue_start_idx on sportmap.games (venue_id, starts_at)
  where status = 'open' and open_slots > 0;

do $$
begin
  if not exists (select from pg_catalog.pg_roles where rolname = 'sportmap_discovery_reader') then
    create role sportmap_discovery_reader nologin;
  end if;
end
$$;

grant usage on schema sportmap, extensions to sportmap_discovery_reader;
grant select on sportmap.cities, sportmap.sports, sportmap.venues, sportmap.games to sportmap_discovery_reader;

alter table sportmap.cities enable row level security;
alter table sportmap.sports enable row level security;
alter table sportmap.venues enable row level security;
alter table sportmap.games enable row level security;

create policy discovery_read_cities on sportmap.cities for select to sportmap_discovery_reader using (true);
create policy discovery_read_sports on sportmap.sports for select to sportmap_discovery_reader using (true);
create policy discovery_read_venues on sportmap.venues for select to sportmap_discovery_reader using (is_public);
create policy discovery_read_games on sportmap.games for select to sportmap_discovery_reader using (
  status = 'open' and open_slots > 0 and starts_at >= now()
  and exists (select from sportmap.venues where id = venue_id and is_public)
);
