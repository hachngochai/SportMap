create table sportmap.football_match_revisions (
  invite_id uuid not null references sportmap.sport_team_invites on delete cascade,
  revision integer not null check (revision >= 0),
  proposer uuid references auth.users on delete set null,
  starts_at timestamptz not null,
  venue_id text references sportmap.venues on delete set null,
  format_id text not null,
  intensity text not null check (intensity in ('friendly','moderate','competitive')),
  duration integer not null check (duration between 15 and 720),
  fee jsonb not null,
  accepted_by uuid references auth.users on delete set null,
  accepted_at timestamptz,
  primary key(invite_id, revision)
);
alter table sportmap.football_match_revisions enable row level security;
revoke all on sportmap.football_match_revisions from public,anon,authenticated,sportmap_discovery_reader;
alter table sportmap.sport_team_invites add column terms_revision integer;
alter table sportmap.sport_team_invites add foreign key (id,terms_revision)
  references sportmap.football_match_revisions(invite_id,revision);

create function sportmap.valid_football_match_terms(country text, terms jsonb)
returns boolean language sql stable set search_path='' as $$
  select coalesce(case when jsonb_typeof(terms) is distinct from 'object' or octet_length(terms::text)>1500 then false
    when jsonb_typeof(terms->'duration') is distinct from 'number' then false
    else terms - array['venueId','formatId','intensity','duration','fee']='{}'::jsonb
      and terms->>'intensity' in ('friendly','moderate','competitive')
      and exists(select from sportmap.sport_domain_catalog c
        cross join lateral jsonb_array_elements(c.definition#>'{disciplines,0,formats}') f
        where c.sport_id='football' and c.version=1 and f->>'id'=terms->>'formatId')
      and (terms->>'duration')::numeric between 15 and 720
      and trunc((terms->>'duration')::numeric)=(terms->>'duration')::numeric
      and jsonb_typeof(terms->'fee')='object'
      and (terms->'fee') - array['cost','amount','unit']='{}'::jsonb
      and terms#>>'{fee,cost}' is not null and sportmap.valid_session_brief('football',terms->'fee')
      and (terms->>'venueId' is null or exists(select from sportmap.group_catalog(country) c
        where c.venue_id=terms->>'venueId' and c.sport_id='football')) end,false)
$$;

create function sportmap.football_match_possible(candidate sportmap.sport_team_invites, starts timestamptz, duration_minutes integer)
returns boolean language sql stable set search_path='' as $$
  select not exists (
    select from sportmap.sport_team_invites i
    left join sportmap.football_match_revisions r on r.invite_id=i.id and r.revision=i.terms_revision
    where i.id<>candidate.id and i.status='accepted'
      and (i.sender_group in (candidate.sender_group,candidate.recipient_group) or i.recipient_group in (candidate.sender_group,candidate.recipient_group))
      and i.starts_at < starts + make_interval(mins => duration_minutes)
      and case when r.duration is null then i.starts_at >= starts else i.starts_at + make_interval(mins => r.duration) > starts end
  )
$$;

-- Legacy reads keep their shape. A legacy writer cannot confirm a versioned proposal.
alter function public.sportmap_send_team_invite(text,uuid,uuid,uuid,timestamp) set schema sportmap;
alter function public.sportmap_answer_team_invite(text,uuid,text) set schema sportmap;
revoke all on function sportmap.sportmap_send_team_invite(text,uuid,uuid,uuid,timestamp),
  sportmap.sportmap_answer_team_invite(text,uuid,text) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_send_team_invite(country text,request_id uuid,from_team uuid,code uuid,local_start timestamp)
returns text language sql security definer set search_path='' as $$
  select case when sportmap.session_location_capability(country)=1 and
    exists(select from sportmap.sport_groups g where g.id=from_team and g.owner_id=auth.uid() and g.sport_id='football')
    then 'unavailable' else sportmap.sportmap_send_team_invite(country,request_id,from_team,code,local_start) end
$$;
create function public.sportmap_answer_team_invite(country text,invite uuid,answer text)
returns text language plpgsql security definer set search_path='' as $$
declare
  proposal sportmap.sport_team_invites%rowtype;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  select * into proposal from sportmap.sport_team_invites i where i.id=invite;
  if not found or proposal.terms_revision is not null then return 'unavailable'; end if;
  if answer='accepted' and proposal.status='pending' and exists(
    select from sportmap.sport_groups g join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
    where g.id=proposal.recipient_group and g.sport_id='football' and g.owner_id=auth.uid()
  ) then
    perform from sportmap.sport_groups g where g.id in (proposal.sender_group,proposal.recipient_group) order by g.id for update;
    if not sportmap.football_match_possible(proposal,proposal.starts_at,1) then return 'full'; end if;
  end if;
  return sportmap.sportmap_answer_team_invite(country,invite,answer);
end
$$;

create function public.sportmap_propose_football_match(
  country text, request_id uuid, from_team uuid, code uuid, local_start timestamp, terms jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  outcome text;
  result sportmap.sport_team_invites%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'unavailable'; end if;
  if request_id is null or not sportmap.valid_football_match_terms(country,terms) then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('football-propose',country,from_team,code,local_start,terms)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  if not exists(select from sportmap.sport_groups g where g.id=from_team and g.owner_id=actor and g.kind='team' and g.sport_id='football')
  then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_propose_football_match.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  if exists(select from sportmap.sport_team_invites i where i.id=request_id) then return 'invalid'; end if;
  if exists(select from sportmap.sport_groups g join sportmap.account_restrictions a on a.user_id=g.owner_id
    where g.team_code=code) then return 'unavailable'; end if;

  outcome:=sportmap.sportmap_send_team_invite(country,request_id,from_team,code,local_start);
  if outcome<>'saved' then return outcome; end if;
  select * into strict result from sportmap.sport_team_invites i where i.id=request_id;
  insert into sportmap.football_match_revisions(invite_id,revision,proposer,starts_at,venue_id,format_id,intensity,duration,fee)
  values(result.id,0,actor,result.starts_at,terms->>'venueId',terms->>'formatId',terms->>'intensity',(terms->>'duration')::numeric::integer,terms->'fee');
  update sportmap.sport_team_invites set terms_revision=0 where id=result.id;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

create function public.sportmap_update_football_match(
  country text, invite uuid, expected_revision integer, request_id uuid, operation text, local_start timestamp, terms jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  proposal sportmap.sport_team_invites%rowtype;
  revision sportmap.football_match_revisions%rowtype;
  sender sportmap.sport_groups%rowtype;
  recipient sportmap.sport_groups%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  zone_name text;
  starts timestamptz;
  fingerprint bytea;
  conflict boolean;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'unavailable'; end if;
  if request_id is null or expected_revision is null or operation is null
    or operation not in ('revise','accepted','declined','withdrawn','cancelled') then return 'invalid'; end if;
  if operation='revise' then
    if not coalesce(isfinite(local_start),false) or not sportmap.valid_football_match_terms(country,terms) then return 'invalid'; end if;
  elsif local_start is not null or terms is not null then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('football-match',country,invite,expected_revision,operation,local_start,terms)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into proposal from sportmap.sport_team_invites i where i.id=invite;
  if not found or proposal.terms_revision is null then return 'unavailable'; end if;
  perform from sportmap.sport_groups g where g.id in (proposal.sender_group,proposal.recipient_group) order by g.id for update;
  select * into proposal from sportmap.sport_team_invites i where i.id=invite for update;
  if not found then return 'unavailable'; end if;
  select g.* into sender from sportmap.sport_groups g
    join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id where g.id=proposal.sender_group;
  select g.* into recipient from sportmap.sport_groups g
    join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id where g.id=proposal.recipient_group;
  if sender.id is null or recipient.id is null or actor not in (sender.owner_id, recipient.owner_id) then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts receipt
    where receipt.actor_id=actor and receipt.request_id=sportmap_update_football_match.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  if proposal.terms_revision<>expected_revision then return 'stale'; end if;
  if proposal.starts_at<=now() then return 'unavailable'; end if;
  select * into strict revision from sportmap.football_match_revisions r where r.invite_id=invite and r.revision=expected_revision;

  if operation in ('revise','accepted') and (
    sportmap.group_blocked(sender.owner_id,recipient.owner_id) or exists(
      select from sportmap.account_restrictions a where a.user_id in (sender.owner_id,recipient.owner_id)))
  then return 'unavailable'; end if;
  if operation='revise' and proposal.status in ('pending','accepted') then
    select c.zone into strict zone_name from sportmap.group_catalog(country) c where c.venue_id=sender.venue_id and c.sport_id=sender.sport_id;
    starts:=local_start at time zone zone_name;
    if starts<=now() or starts>now()+interval '30 days' or (starts at time zone zone_name)<>local_start then return 'invalid'; end if;
    if starts=revision.starts_at and terms->>'venueId' is not distinct from revision.venue_id and terms->>'formatId'=revision.format_id
      and terms->>'intensity'=revision.intensity and (terms->>'duration')::numeric=revision.duration and terms->'fee'=revision.fee
      and revision.proposer in (sender.owner_id,recipient.owner_id)
    then return 'unchanged'; end if;
    insert into sportmap.football_match_revisions(invite_id,revision,proposer,starts_at,venue_id,format_id,intensity,duration,fee)
    values(invite,expected_revision+1,actor,starts,terms->>'venueId',terms->>'formatId',terms->>'intensity',(terms->>'duration')::numeric::integer,terms->'fee');
    update sportmap.sport_team_invites set terms_revision=expected_revision+1,starts_at=starts,status='pending' where id=invite;
  elsif operation='accepted' and proposal.status='pending' and actor<>revision.proposer and revision.proposer in (sender.owner_id,recipient.owner_id) then
    if revision.venue_id is null or revision.fee->>'cost'='unknown' or not exists(
      select from sportmap.group_catalog(country) c where c.venue_id=revision.venue_id and c.sport_id='football')
    then return 'invalid'; end if;
    conflict:=not sportmap.football_match_possible(proposal,revision.starts_at,revision.duration);
    if conflict then return 'full'; end if;
    update sportmap.football_match_revisions set accepted_by=actor,accepted_at=clock_timestamp()
      where invite_id=invite and football_match_revisions.revision=expected_revision;
    update sportmap.sport_team_invites set status='accepted' where id=invite;
  elsif (operation='declined' and proposal.status='pending' and revision.proposer is distinct from actor)
    or (operation='withdrawn' and proposal.status='pending' and revision.proposer=actor)
    or (operation='cancelled' and proposal.status='accepted')
  then
    update sportmap.sport_team_invites set status=operation where id=invite;
  else return 'unavailable'; end if;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

create function public.sportmap_football_match(country text, invite uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'ownTeam',case when sender.owner_id=auth.uid() then sender.name else recipient.name end,
    'opponent',case when sender.owner_id=auth.uid() then recipient.name else sender.name end,
    'startsAt',r.starts_at,'localStart',to_char(r.starts_at at time zone from_venue.zone,'YYYY-MM-DD"T"HH24:MI'),
    'zone',from_venue.zone,'status',i.status,'revision',r.revision,'proposerIsViewer',r.proposer is not distinct from auth.uid(),
    'venueName',v.name,'venueAddress',v.area,'venueCity',c.name_vi,'activeVenue',match_venue.venue_id is not null,
    'canAccept',coalesce(r.proposer in (sender.owner_id,recipient.owner_id) and r.proposer<>auth.uid()
      and r.fee->>'cost'<>'unknown' and match_venue.venue_id is not null and i.status='pending' and i.starts_at>now()
      and sportmap.football_match_possible(i,r.starts_at,r.duration)
      and not exists(select from sportmap.account_restrictions a where a.user_id in (sender.owner_id,recipient.owner_id)),false),
    'formsOpen',i.starts_at>now() and i.status in ('pending','accepted'),
    'terms',jsonb_build_object('venueId',r.venue_id,'formatId',r.format_id,'intensity',r.intensity,'duration',r.duration,'fee',r.fee))
  from sportmap.sport_team_invites i
  join sportmap.football_match_revisions r on r.invite_id=i.id and r.revision=i.terms_revision
  join sportmap.sport_groups sender on sender.id=i.sender_group join sportmap.sport_groups recipient on recipient.id=i.recipient_group
  join sportmap.group_catalog(country) from_venue on from_venue.venue_id=sender.venue_id and from_venue.sport_id=sender.sport_id
  join sportmap.group_catalog(country) to_venue on to_venue.venue_id=recipient.venue_id and to_venue.sport_id=recipient.sport_id
  left join sportmap.venues v on v.id=r.venue_id left join sportmap.cities c on c.id=v.city_id
  left join sportmap.group_catalog(country) match_venue on match_venue.venue_id=r.venue_id and match_venue.sport_id='football'
  where i.id=invite and sportmap.session_location_capability(country)=1 and public.sportmap_account_access()
    and auth.uid() in (sender.owner_id,recipient.owner_id) and not sportmap.group_blocked(sender.owner_id,recipient.owner_id)
$$;

create function public.sportmap_football_match_team(country text, team uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',g.name,'zone',c.zone)
  from sportmap.sport_groups g join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  where g.id=team and g.owner_id=auth.uid() and g.kind='team' and g.sport_id='football'
    and sportmap.session_location_capability(country)=1 and public.sportmap_account_access()
$$;

create or replace function sportmap.notify_team_invite() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' and new.terms_revision is null and exists(
    select from sportmap.sport_groups g join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
    where g.id=new.sender_group and g.sport_id='football' and sportmap.session_location_capability(c.country_code)=1
  ) then return null; end if;
  if tg_op='UPDATE' and new.status=old.status and new.terms_revision is not distinct from old.terms_revision then return null; end if;
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
  select other.owner_id,case when new.status='pending' then 'team_invite' else 'team_match' end,
    case when new.terms_revision is null then '/groups#team-'||other.id::text else '/groups/matches/'||new.id::text end,
    'team:'||new.id::text||':'||new.status||coalesce(':'||new.terms_revision::text,'')
  from sportmap.sport_groups other
  join sportmap.venues v on v.id=other.venue_id
  join sportmap.cities c on c.id=v.city_id
  join sportmap.countries co on co.code=c.country_code and co.session_locations_enabled and co.core_features_enabled
  where other.owner_id is not null and other.id in (new.sender_group,new.recipient_group) and other.owner_id is distinct from auth.uid()
  on conflict do nothing;
  return null;
end
$$;
drop trigger notify_team_invite on sportmap.sport_team_invites;
create trigger notify_team_invite after insert or update of status,terms_revision on sportmap.sport_team_invites
for each row execute function sportmap.notify_team_invite();

revoke all on function sportmap.valid_football_match_terms(text,jsonb),
  sportmap.football_match_possible(sportmap.sport_team_invites,timestamptz,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
revoke all on function public.sportmap_send_team_invite(text,uuid,uuid,uuid,timestamp), public.sportmap_answer_team_invite(text,uuid,text),
  public.sportmap_propose_football_match(text,uuid,uuid,uuid,timestamp,jsonb),
  public.sportmap_update_football_match(text,uuid,integer,uuid,text,timestamp,jsonb), public.sportmap_football_match(text,uuid),
  public.sportmap_football_match_team(text,uuid) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_send_team_invite(text,uuid,uuid,uuid,timestamp), public.sportmap_answer_team_invite(text,uuid,text),
  public.sportmap_propose_football_match(text,uuid,uuid,uuid,timestamp,jsonb),
  public.sportmap_update_football_match(text,uuid,integer,uuid,text,timestamp,jsonb), public.sportmap_football_match(text,uuid),
  public.sportmap_football_match_team(text,uuid) to authenticated;
CREATE OR REPLACE FUNCTION public.sportmap_my_sport_groups(country text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with viewer as (select auth.uid() as actor), visible as (
    select g.*, c.zone, v.name as venue_name, s.name_vi as sport_name, g.owner_id = viewer.actor as mine, m.approved, viewer.actor,
      (g.owner_id = viewer.actor or (m.approved and not sportmap.group_blocked(viewer.actor, g.owner_id))) as can_see_schedule
    from sportmap.sport_groups g cross join viewer
    join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
    join sportmap.venues v on v.id = g.venue_id join sportmap.sports s on s.id = g.sport_id
    left join sportmap.sport_group_members m on m.group_id = g.id and m.user_id = viewer.actor
    where viewer.actor = g.owner_id or m.user_id is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name, 'kind', g.kind, 'mine', g.mine, 'approved', coalesce(g.approved, false),
    'venue', case when g.can_see_schedule then g.venue_name end, 'sport', g.sport_name, 'sportId', g.sport_id, 'zone', g.zone,
    'weekday', case when g.can_see_schedule then g.weekday end,
    'time', case when g.can_see_schedule then to_char(g.local_time, 'HH24:MI') end,
    'capacity', case when g.can_see_schedule then g.capacity end,
    'joinCode', case when g.mine then g.join_code end, 'teamCode', case when g.mine then g.team_code end,
    'members', case when g.mine then (select jsonb_agg(jsonb_build_object('id', m.id, 'alias', m.alias, 'approved', m.approved)
      order by m.approved, m.alias, m.id) from sportmap.sport_group_members m where m.group_id = g.id and m.user_id <> g.owner_id) end,
    'occurrences', case when g.can_see_schedule then sportmap.group_occurrences_summary(g.id,g.actor) end,
    'teamInvites', case when g.mine and g.kind = 'team' then (
      select jsonb_agg(to_jsonb(i) order by i."startsAt", i.id) from (
        select ti.id, ti.starts_at as "startsAt", ti.status, ti.terms_revision as revision, other.name, ti.recipient_group = g.id as incoming
        from sportmap.sport_team_invites ti join sportmap.sport_groups other on
          other.id = case when ti.sender_group = g.id then ti.recipient_group else ti.sender_group end
        join sportmap.group_catalog(country) c on c.venue_id = other.venue_id and c.sport_id = other.sport_id
        where (ti.sender_group = g.id or ti.recipient_group = g.id) and ti.starts_at > now()
          and not sportmap.group_blocked(g.actor, other.owner_id)
        order by ti.starts_at, ti.id limit 60
      ) i) end
  ) order by g.mine desc, g.name, g.id), '[]'::jsonb) from visible g
$function$;
notify pgrst, 'reload schema';
