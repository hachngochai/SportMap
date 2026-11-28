-- Operator-only review. No web/service-role path or automatic source approval.
alter table sportmap.venue_import_candidates drop constraint venue_import_candidates_review_status_check;
alter table sportmap.venue_import_candidates add constraint venue_import_candidates_review_status_check
  check (review_status in ('pending','rejected','approved'));
alter table sportmap.venue_import_candidates add column venue_id text references sportmap.venues;
create table sportmap.venue_public_sources (
  source_key text primary key references sportmap.venue_import_candidates,
  venue_id text not null unique references sportmap.venues,
  source_url text not null,
  source_version bigint not null,
  licence text not null check (licence='ODbL-1.0'),
  aliases jsonb not null check (jsonb_typeof(aliases)='array' and jsonb_array_length(aliases)<=12),
  verified_at timestamptz not null default clock_timestamp()
);
create table sportmap.venue_review_history (
  id bigint generated always as identity primary key,
  source_key text not null references sportmap.venue_import_candidates,
  source_hash text not null,
  decision text not null check (decision in ('approve','reject')),
  venue_id text references sportmap.venues,
  operator_label text not null,
  evidence_url text not null,
  note text not null,
  reviewed_at timestamptz not null default clock_timestamp()
);
alter table sportmap.venue_public_sources enable row level security;
alter table sportmap.venue_review_history enable row level security;
revoke all on sportmap.venue_public_sources,sportmap.venue_review_history from public,anon,authenticated,sportmap_discovery_reader;
grant select on sportmap.venue_public_sources to sportmap_discovery_reader;
create policy read_public_venue_sources on sportmap.venue_public_sources for select to sportmap_discovery_reader
  using (exists(select from sportmap.venues v where v.id=venue_id and v.is_public));

-- A changed source must be checked again. Keep its last approved provenance for audit,
-- but remove it from the playable public catalog until an operator re-approves it.
create function sportmap.invalidate_changed_venue_source() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.snapshot_hash is distinct from new.snapshot_hash then
    new.review_status := 'pending'; new.review_note := '';
    if old.venue_id is not null then update sportmap.venues set is_public=false where id=old.venue_id; end if;
  end if;
  return new;
end $$;
revoke all on function sportmap.invalidate_changed_venue_source() from public,anon,authenticated,sportmap_discovery_reader;
create trigger invalidate_changed_venue_source before update of snapshot_hash on sportmap.venue_import_candidates
  for each row execute function sportmap.invalidate_changed_venue_source();

-- SECURITY INVOKER intentionally: only the database operator can execute this.
-- Exact source hash prevents a review made against an outdated export from publishing.
create function sportmap.review_venue_candidate(target_source text, expected_hash text, decision text, review jsonb)
returns text language plpgsql set search_path='' as $$
declare
  candidate sportmap.venue_import_candidates%rowtype;
  city sportmap.cities%rowtype;
  target_id text;
  verified_point extensions.geometry(Point,4326);
  longitude float8; latitude float8;
  verified_name text := btrim(review->>'name');
  verified_area text := btrim(review->>'area');
  evidence text := review->>'evidence_url';
  operator_name text := btrim(review->>'operator');
  operator_review_note text := btrim(review->>'note');
  approved_aliases jsonb := coalesce(review->'aliases','[]'::jsonb);
begin
  if decision is null or decision not in ('approve','reject') or review is null or jsonb_typeof(review)<>'object'
    or octet_length(review::text)>12000
    or exists(select from jsonb_object_keys(review) k where k not in ('name','area','city_id','longitude','latitude','evidence_url','operator','note','aliases','public_access_confirmed'))
    or operator_name is null or char_length(operator_name) not between 3 and 80
    or not sportmap.valid_game_description(operator_name)
    or operator_review_note is null or char_length(operator_review_note) not between 20 and 500 or not sportmap.valid_game_description(operator_review_note)
    or evidence is null or char_length(evidence)>500 or evidence !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+/'
    or evidence ~ '[[:space:]@]' then return 'invalid'; end if;
  select * into candidate from sportmap.venue_import_candidates where source_key=target_source for update;
  if not found then return 'not_found'; end if;
  if expected_hash is distinct from candidate.snapshot_hash then return 'stale'; end if;
  if decision='reject' then
    if candidate.venue_id is not null then update sportmap.venues set is_public=false where id=candidate.venue_id; end if;
    update sportmap.venue_import_candidates set review_status='rejected',review_note=operator_review_note where source_key=target_source;
  else
    if review->'public_access_confirmed' is distinct from 'true'::jsonb
      or candidate.extract_at < now()-interval '30 days' or candidate.extract_at > now()+interval '5 minutes'
      or verified_name is null or char_length(verified_name) not between 2 and 160 or not sportmap.valid_game_description(verified_name)
      or verified_area is null or char_length(verified_area) not between 2 and 160 or not sportmap.valid_game_description(verified_area)
      or jsonb_typeof(approved_aliases)<>'array' then return 'invalid'; end if;
    if jsonb_array_length(approved_aliases)>12 or exists(select from jsonb_array_elements(approved_aliases) a
      where jsonb_typeof(a)<>'string' or char_length(a #>> '{}') not between 2 and 160 or not sportmap.valid_game_description(a #>> '{}')) then return 'invalid'; end if;
    if jsonb_typeof(review->'longitude') is distinct from 'number' or jsonb_typeof(review->'latitude') is distinct from 'number' then return 'invalid'; end if;
    longitude := (review->>'longitude')::float8; latitude := (review->>'latitude')::float8;
    if longitude not between -180 and 180 or latitude not between -85 and 85 then return 'invalid'; end if;
    verified_point := extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326);
    select * into city from sportmap.cities where id=review->>'city_id' and country_code=candidate.country_code;
    if not found or not extensions.st_covers(city.bounds,verified_point)
      or not extensions.st_dwithin(candidate.point::extensions.geography,verified_point::extensions.geography,500)
      or exists(select from unnest(candidate.sport_ids) s where not exists(select from sportmap.sports where id=s)) then return 'invalid'; end if;
    target_id := coalesce(candidate.venue_id,'osm-' || replace(substr(candidate.source_key,5),'/','-'));
    -- Serialize duplicate checks across distinct source IDs. Operators must resolve
    -- duplicate branches/OSM objects explicitly; do not silently merge real venues.
    lock table sportmap.venues in share row exclusive mode;
    if exists(select from sportmap.venues v where v.id<>target_id
      and extensions.st_dwithin(v.point::extensions.geography,verified_point::extensions.geography,40)
      and lower(btrim(v.name))=lower(verified_name)) then return 'duplicate'; end if;
    if candidate.venue_id is null and exists(select from sportmap.venues where id=target_id) then return 'duplicate'; end if;
    if candidate.venue_id is not null and exists(select from sportmap.games g join sportmap.venues v on v.id=g.venue_id
      where g.venue_id=target_id and g.status='open' and g.starts_at>now()
      and (v.city_id<>city.id or v.name<>verified_name or v.area<>verified_area or not extensions.st_equals(v.point,verified_point))) then return 'in_use'; end if;
    insert into sportmap.venues(id,city_id,name,area,point,is_public)
      values(target_id,city.id,verified_name,verified_area,verified_point,true)
    on conflict(id) do update set city_id=excluded.city_id,name=excluded.name,area=excluded.area,point=excluded.point,is_public=true;
    delete from sportmap.venue_sports where venue_id=target_id;
    insert into sportmap.venue_sports(venue_id,sport_id) select target_id,s from unnest(candidate.sport_ids) s;
    insert into sportmap.venue_public_sources(source_key,venue_id,source_url,source_version,licence,aliases)
      values(candidate.source_key,target_id,candidate.source_url,candidate.source_version,candidate.licence,approved_aliases)
    on conflict(source_key) do update set source_version=excluded.source_version,aliases=excluded.aliases,verified_at=clock_timestamp();
    update sportmap.venue_import_candidates set review_status='approved',venue_id=target_id,review_note=operator_review_note where source_key=target_source;
  end if;
  insert into sportmap.venue_review_history(source_key,source_hash,decision,venue_id,operator_label,evidence_url,note)
    values(candidate.source_key,candidate.snapshot_hash,decision,coalesce(target_id,candidate.venue_id),operator_name,evidence,operator_review_note);
  return case when decision='approve' then 'approved' else 'rejected' end;
end $$;
revoke all on function sportmap.review_venue_candidate(text,text,text,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
