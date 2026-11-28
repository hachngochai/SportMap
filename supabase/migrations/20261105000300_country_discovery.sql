create table sportmap.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name_vi text not null,
  name_en text not null,
  time_zone text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  bounds extensions.geometry(Polygon, 4326) not null
);

-- Default map viewport, not an administrative boundary.
insert into sportmap.countries (code, name_vi, name_en, time_zone, currency, bounds)
values ('VN', 'Việt Nam', 'Vietnam', 'Asia/Ho_Chi_Minh', 'VND',
  extensions.st_makeenvelope(101.8, 7.8, 116, 23.5, 4326));

alter table sportmap.cities add column country_code text references sportmap.countries;
update sportmap.cities set country_code = 'VN' where country_code is null;
alter table sportmap.cities alter column country_code set not null;
create index cities_country_idx on sportmap.cities (country_code);

alter table sportmap.countries enable row level security;
grant select on sportmap.countries to sportmap_discovery_reader;
create policy discovery_read_countries on sportmap.countries
  for select to sportmap_discovery_reader using (true);
