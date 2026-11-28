create table sportmap.venue_proposals(
 id uuid primary key,submitted_by uuid references auth.users on delete set null,kind text not null check(kind in ('new','correction','closed')),
 venue_id text references sportmap.venues,name text not null check(char_length(name) between 3 and 160),address text not null check(char_length(address) between 5 and 250),
 source_url text not null check(source_url ~ '^https://[^[:space:]@]+$' and char_length(source_url)<=500),note text not null check(char_length(note) between 10 and 500),
 status text not null default 'pending' check(status in ('pending','published','rejected','merged','closed')),revision integer not null default 0,
 created_at timestamptz not null default clock_timestamp(),reviewed_at timestamptz,reviewed_by uuid references auth.users on delete set null,review_note text,verified_venue text references sportmap.venues
);
create index venue_proposal_queue on sportmap.venue_proposals(status,created_at,id);
create index venue_proposal_submitter on sportmap.venue_proposals(submitted_by,created_at);
alter table sportmap.venue_proposals enable row level security;
revoke all on sportmap.venue_proposals from public,anon,authenticated,sportmap_discovery_reader;
create table sportmap.venue_editorial_sources(venue_id text primary key references sportmap.venues,source_url text not null,licence text not null check(licence in ('permission','CC0','ODbL-1.0')),verified_at timestamptz not null,proposal_id uuid not null references sportmap.venue_proposals,verified_by uuid references auth.users on delete set null);
alter table sportmap.venue_editorial_sources enable row level security;
revoke all on sportmap.venue_editorial_sources from public,anon,authenticated,sportmap_discovery_reader;
grant select(venue_id,source_url,licence,verified_at) on sportmap.venue_editorial_sources to sportmap_discovery_reader;
create policy public_venue_editorial_sources on sportmap.venue_editorial_sources for select to sportmap_discovery_reader using(exists(select from sportmap.venues v where v.id=venue_id and v.is_public));

create function public.sportmap_propose_venue(request_id uuid,proposal_kind text,target_venue text,venue_name text,venue_address text,evidence_url text,proposal_note text) returns text
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();existing sportmap.venue_proposals%rowtype;
begin
 if actor is null or not public.sportmap_account_access() then return 'forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended('venue-proposal:'||actor,0));
 select * into existing from sportmap.venue_proposals where id=request_id;
 if found then return case when existing.submitted_by=actor then 'saved' else 'invalid' end;end if;
 if request_id is null or proposal_kind is null or proposal_kind not in ('new','correction','closed') or venue_name is null or char_length(btrim(venue_name)) not between 3 and 160 or venue_address is null or char_length(btrim(venue_address)) not between 5 and 250 or proposal_note is null or char_length(btrim(proposal_note)) not between 10 and 500 or evidence_url is null or evidence_url !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+/[^[:space:]@]*$' or char_length(evidence_url)>500
 or not sportmap.valid_game_description(venue_name) or not sportmap.valid_game_description(venue_address) or not sportmap.valid_game_description(proposal_note) then return 'invalid';end if;
 if proposal_kind<>'new' and not exists(select from sportmap.venues where id=target_venue and is_public) then return 'invalid';end if;
 if (select count(*) from sportmap.venue_proposals where submitted_by=actor and created_at>clock_timestamp()-interval '1 day')>=5 or (select count(*) from sportmap.venue_proposals where submitted_by=actor and status='pending')>=10 then return 'limited';end if;
 insert into sportmap.venue_proposals(id,submitted_by,kind,venue_id,name,address,source_url,note) values(request_id,actor,proposal_kind,case when proposal_kind='new' then null else target_venue end,btrim(venue_name),btrim(venue_address),evidence_url,btrim(proposal_note));return 'saved';
end $$;
revoke all on function public.sportmap_propose_venue(uuid,text,text,text,text,text,text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_propose_venue(uuid,text,text,text,text,text,text) to authenticated;

create function public.sportmap_venue_proposal_queue(before_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.sportmap_is_admin() or not public.sportmap_account_access() then return null;end if;
 return (select coalesce(jsonb_agg(to_jsonb(row)),'[]') from (select id,kind,venue_id,name,address,source_url,note,status,revision,created_at from sportmap.venue_proposals where status='pending' and (before_id is null or id>before_id) order by id limit 30)row);
end $$;
revoke all on function public.sportmap_venue_proposal_queue(uuid) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_venue_proposal_queue(uuid) to authenticated;

create function public.sportmap_review_venue_proposal(proposal_id uuid,expected_revision integer,decision text,review jsonb) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();p sportmap.venue_proposals%rowtype;city sportmap.cities%rowtype;verified_point extensions.geometry;target text;v_review_note text:=btrim(review->>'note');sports text[];
begin
 if actor is null or not public.sportmap_is_admin() or not public.sportmap_account_access() then return 'forbidden';end if;
 if expected_revision is null or expected_revision<0 or decision is null or decision not in ('reject','publish','merge','closed') or review is null or jsonb_typeof(review)<>'object' or octet_length(review::text)>6000 or v_review_note is null or char_length(v_review_note) not between 10 and 500 or not sportmap.valid_game_description(v_review_note) then return 'invalid';end if;
 select * into p from sportmap.venue_proposals where id=proposal_id for update;
 if not found or p.status<>'pending' or p.revision<>expected_revision then return 'stale';end if;
 if decision='reject' then update sportmap.venue_proposals set status='rejected',revision=revision+1,reviewed_at=clock_timestamp(),reviewed_by=actor,review_note=v_review_note where id=proposal_id;return 'saved';end if;
 target:=case when p.kind='new' then 'proposal-'||p.id::text else p.venue_id end;
 if decision='merge' then
  target:=review->>'venue_id';if not exists(select from sportmap.venues where id=target and is_public) then return 'invalid';end if;
 elsif decision='closed' then
  if p.kind<>'closed' or target is null then return 'invalid';end if;
  if exists(select from sportmap.games where venue_id=target and starts_at>now() and status='open') then return 'conflict';end if;
  update sportmap.venues set is_public=false where id=target;
 else
  if p.kind='closed' or review->>'public_access_confirmed' is distinct from 'true' or review->>'source_url' is null or review->>'source_url' !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+/[^[:space:]@]*$' or char_length(review->>'source_url')>500 or review->>'licence' is null or review->>'licence' not in ('permission','CC0','ODbL-1.0') then return 'invalid';end if;
  if review->>'name' is null or char_length(btrim(review->>'name')) not between 3 and 160 or review->>'address' is null or char_length(btrim(review->>'address')) not between 5 and 250 or not sportmap.valid_game_description(review->>'name') or not sportmap.valid_game_description(review->>'address') then return 'invalid';end if;
  select * into city from sportmap.cities where id=review->>'city_id';if not found then return 'invalid';end if;
  if jsonb_typeof(review->'lng') is distinct from 'number' or jsonb_typeof(review->'lat') is distinct from 'number' then return 'invalid';end if;
  verified_point:=extensions.st_setsrid(extensions.st_makepoint((review->>'lng')::float8,(review->>'lat')::float8),4326);
  if not extensions.st_covers(city.bounds,verified_point) or (city.search_region_id is not null and not exists(select from sportmap.search_regions where id=city.search_region_id and extensions.st_covers(geometry,verified_point))) then return 'invalid';end if;
  if jsonb_typeof(review->'sports') is distinct from 'array' or jsonb_array_length(review->'sports') not between 1 and 9 then return 'invalid';end if;
  select array_agg(distinct value) into sports from jsonb_array_elements_text(review->'sports');if exists(select from unnest(sports)s where not exists(select from sportmap.sports where id=s)) then return 'invalid';end if;
  -- Serialize publication to avoid duplicate races. A nearby same-name record needs merge review.
  perform pg_advisory_xact_lock(hashtextextended('venue-publication',0));
  if exists(select from sportmap.venues v where v.id<>target and lower(btrim(v.name))=lower(btrim(review->>'name')) and extensions.st_dwithin(v.point::extensions.geography,verified_point::extensions.geography,250)) then return 'duplicate';end if;
  if p.kind='correction' and exists(select from sportmap.games where venue_id=target and starts_at>now() and status='open') then return 'conflict';end if;
  insert into sportmap.venues(id,city_id,name,area,point,is_public) values(target,city.id,btrim(review->>'name'),btrim(review->>'address'),verified_point,true) on conflict(id) do update set city_id=excluded.city_id,name=excluded.name,area=excluded.area,point=excluded.point,is_public=true;
  delete from sportmap.venue_sports where venue_id=target;insert into sportmap.venue_sports(venue_id,sport_id) select target,unnest(sports);
  insert into sportmap.venue_editorial_sources(venue_id,source_url,licence,verified_at,proposal_id,verified_by) values(target,review->>'source_url',review->>'licence',clock_timestamp(),p.id,actor) on conflict(venue_id) do update set source_url=excluded.source_url,licence=excluded.licence,verified_at=excluded.verified_at,proposal_id=excluded.proposal_id,verified_by=excluded.verified_by;
 end if;
 update sportmap.venue_proposals set status=case decision when 'publish' then 'published' when 'merge' then 'merged' else 'closed' end,verified_venue=target,revision=revision+1,reviewed_at=clock_timestamp(),reviewed_by=actor,review_note=v_review_note where id=proposal_id;return 'saved';
end $$;
revoke all on function public.sportmap_review_venue_proposal(uuid,integer,text,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_review_venue_proposal(uuid,integer,text,jsonb) to authenticated;
notify pgrst,'reload schema';
