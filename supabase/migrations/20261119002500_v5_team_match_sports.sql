-- One revision and capacity workflow for teams of either sport.
alter table sportmap.football_match_revisions rename to team_match_revisions;
alter table sportmap.team_match_revisions add column sport_id text not null default 'football' check(sport_id in ('football','basketball')),
  add column rules jsonb,
  add check((sport_id='football' and rules is null) or (sport_id='basketball' and jsonb_typeof(rules) is not distinct from 'object'));
create view sportmap.football_match_revisions with (security_invoker=true) as
  select invite_id,revision,proposer,starts_at,venue_id,format_id,intensity,duration,fee,accepted_by,accepted_at
  from sportmap.team_match_revisions where sport_id='football';
revoke all on sportmap.football_match_revisions from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.valid_basketball_match_rules(rules jsonb,format text)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(rules) is distinct from 'object' or rules-array['court','access','round']<>'{}'
    or not coalesce(format in ('3v3','5v5'),false)
    or not coalesce(rules->>'court' in ('half','full'),false)
    or not coalesce(rules->>'access' in ('public-shared','host-arranged','unknown'),false)
    or format='5v5' and rules->>'court'<>'full'
  then return false; end if;
  return sportmap.valid_basketball_round(rules->'round');
end
$$;

create function sportmap.valid_team_match_terms(country text, target_sport text, terms jsonb)
returns boolean language sql stable set search_path='' as $$
  select coalesce(case when jsonb_typeof(terms) is distinct from 'object' or octet_length(terms::text)>1500 then false
    when target_sport not in ('football','basketball') then false
    when jsonb_typeof(terms->'duration') is distinct from 'number' then false
    else terms - array['venueId','formatId','intensity','duration','fee','basketball']='{}'::jsonb
      and (case when target_sport='basketball' then sportmap.valid_basketball_match_rules(terms->'basketball',terms->>'formatId')
        else not (terms?'basketball') end)
      and terms->>'intensity' in ('friendly','moderate','competitive')
      and exists(select from sportmap.sport_domain_catalog c
        cross join lateral jsonb_array_elements(c.definition#>'{disciplines,0,formats}') f
        where c.sport_id=target_sport and c.version=1 and f->>'id'=terms->>'formatId')
      and (terms->>'duration')::numeric between 15 and 720
      and trunc((terms->>'duration')::numeric)=(terms->>'duration')::numeric
      and jsonb_typeof(terms->'fee')='object'
      and (terms->'fee') - array['cost','amount','unit']='{}'::jsonb
      and terms#>>'{fee,cost}' is not null and sportmap.valid_session_brief(target_sport,terms->'fee')
      and (terms->>'venueId' is null or exists(select from sportmap.group_catalog(country) c
        where c.venue_id=terms->>'venueId' and c.sport_id=target_sport)) end,false)
$$;

create function sportmap.team_match_possible(candidate sportmap.sport_team_invites, starts timestamptz, duration_minutes integer)
returns boolean language sql stable set search_path='' as $$
  select not exists (
    select from sportmap.sport_team_invites i
    left join sportmap.team_match_revisions r on r.invite_id=i.id and r.revision=i.terms_revision
    where i.id<>candidate.id and i.status='accepted'
      and (i.sender_group in (candidate.sender_group,candidate.recipient_group) or i.recipient_group in (candidate.sender_group,candidate.recipient_group))
      and i.starts_at < starts + make_interval(mins => duration_minutes)
      and case when r.duration is null then i.starts_at >= starts else i.starts_at + make_interval(mins => r.duration) > starts end
  )
$$;

create or replace function public.sportmap_send_team_invite(country text,request_id uuid,from_team uuid,code uuid,local_start timestamp)
returns text language sql security definer set search_path='' as $$
  select case when sportmap.session_location_capability(country)=1 and
    exists(select from sportmap.sport_groups g where g.id=from_team and g.owner_id=auth.uid() and g.sport_id in ('football','basketball'))
    then 'unavailable' else sportmap.sportmap_send_team_invite(country,request_id,from_team,code,local_start) end
$$;
create or replace function public.sportmap_answer_team_invite(country text,invite uuid,answer text)
returns text language plpgsql security definer set search_path='' as $$
declare
  proposal sportmap.sport_team_invites%rowtype;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  select * into proposal from sportmap.sport_team_invites i where i.id=invite;
  if not found or proposal.terms_revision is not null then return 'unavailable'; end if;
  if answer='accepted' and proposal.status='pending' and exists(
    select from sportmap.sport_groups g join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
    where g.id=proposal.recipient_group and g.sport_id in ('football','basketball') and g.owner_id=auth.uid()
  ) then
    perform from sportmap.sport_groups g where g.id in (proposal.sender_group,proposal.recipient_group) order by g.id for update;
    if not sportmap.team_match_possible(proposal,proposal.starts_at,1) then return 'full'; end if;
  end if;
  return sportmap.sportmap_answer_team_invite(country,invite,answer);
end
$$;

create function public.sportmap_propose_team_match_v2(
  country text, target_sport text, request_id uuid, from_team uuid, code uuid, local_start timestamp, terms jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  outcome text;
  result sportmap.sport_team_invites%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'unavailable'; end if;
  if request_id is null or not sportmap.valid_team_match_terms(country,target_sport,terms) then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array(target_sport||'-propose',country,from_team,code,local_start,terms)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  if not exists(select from sportmap.sport_groups g where g.id=from_team and g.owner_id=actor and g.kind='team' and g.sport_id=target_sport)
  then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_propose_team_match_v2.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  if exists(select from sportmap.sport_team_invites i where i.id=request_id) then return 'invalid'; end if;
  if exists(select from sportmap.sport_groups g join sportmap.account_restrictions a on a.user_id=g.owner_id
    where g.team_code=code) then return 'unavailable'; end if;

  outcome:=sportmap.sportmap_send_team_invite(country,request_id,from_team,code,local_start);
  if outcome<>'saved' then return outcome; end if;
  select * into strict result from sportmap.sport_team_invites i where i.id=request_id;
  insert into sportmap.team_match_revisions(invite_id,revision,proposer,starts_at,venue_id,format_id,intensity,duration,fee,sport_id,rules)
  values(result.id,0,actor,result.starts_at,terms->>'venueId',terms->>'formatId',terms->>'intensity',(terms->>'duration')::numeric::integer,terms->'fee',target_sport,terms->'basketball');
  update sportmap.sport_team_invites set terms_revision=0 where id=result.id;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

create function public.sportmap_update_team_match_v2(
  country text, target_sport text, invite uuid, expected_revision integer, request_id uuid, operation text, local_start timestamp, terms jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  proposal sportmap.sport_team_invites%rowtype;
  revision sportmap.team_match_revisions%rowtype;
  sender sportmap.sport_groups%rowtype;
  recipient sportmap.sport_groups%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  zone_name text;
  starts timestamptz;
  fingerprint bytea;
  conflict boolean;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'unavailable'; end if;
  if target_sport is null or target_sport not in ('football','basketball') or request_id is null or expected_revision is null or operation is null
    or operation not in ('revise','accepted','declined','withdrawn','cancelled') then return 'invalid'; end if;
  if operation='revise' then
    if not coalesce(isfinite(local_start),false) or not sportmap.valid_team_match_terms(country,target_sport,terms) then return 'invalid'; end if;
  elsif local_start is not null or terms is not null then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array(target_sport||'-match',country,invite,expected_revision,operation,local_start,terms)::text,'UTF8'));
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
  if sender.id is null or recipient.id is null or actor not in (sender.owner_id, recipient.owner_id)
    or sender.sport_id is distinct from target_sport or recipient.sport_id is distinct from target_sport then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts receipt
    where receipt.actor_id=actor and receipt.request_id=sportmap_update_team_match_v2.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  if proposal.terms_revision<>expected_revision then return 'stale'; end if;
  if proposal.starts_at<=now() then return 'unavailable'; end if;
  select * into strict revision from sportmap.team_match_revisions r where r.invite_id=invite and r.revision=expected_revision and r.sport_id=target_sport;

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
      and terms->'basketball' is not distinct from revision.rules
      and revision.proposer in (sender.owner_id,recipient.owner_id)
    then return 'unchanged'; end if;
    insert into sportmap.team_match_revisions(invite_id,revision,proposer,starts_at,venue_id,format_id,intensity,duration,fee,sport_id,rules)
    values(invite,expected_revision+1,actor,starts,terms->>'venueId',terms->>'formatId',terms->>'intensity',(terms->>'duration')::numeric::integer,terms->'fee',target_sport,terms->'basketball');
    update sportmap.sport_team_invites set terms_revision=expected_revision+1,starts_at=starts,status='pending' where id=invite;
  elsif operation='accepted' and proposal.status='pending' and actor<>revision.proposer and revision.proposer in (sender.owner_id,recipient.owner_id) then
    if revision.venue_id is null or revision.fee->>'cost'='unknown' or not exists(
      select from sportmap.group_catalog(country) c where c.venue_id=revision.venue_id and c.sport_id=target_sport)
    then return 'invalid'; end if;
    conflict:=not sportmap.team_match_possible(proposal,revision.starts_at,revision.duration);
    if conflict then return 'full'; end if;
    update sportmap.team_match_revisions set accepted_by=actor,accepted_at=clock_timestamp()
      where invite_id=invite and team_match_revisions.revision=expected_revision;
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

create function public.sportmap_team_match_v2(country text, invite uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'sport',r.sport_id,'ownTeam',case when sender.owner_id=auth.uid() then sender.name else recipient.name end,
    'opponent',case when sender.owner_id=auth.uid() then recipient.name else sender.name end,
    'startsAt',r.starts_at,'localStart',to_char(r.starts_at at time zone from_venue.zone,'YYYY-MM-DD"T"HH24:MI'),
    'zone',from_venue.zone,'status',i.status,'revision',r.revision,'proposerIsViewer',r.proposer is not distinct from auth.uid(),
    'venueName',v.name,'venueAddress',v.area,'venueCity',c.name_vi,'activeVenue',match_venue.venue_id is not null,
    'canAccept',coalesce(r.proposer in (sender.owner_id,recipient.owner_id) and r.proposer<>auth.uid()
      and r.fee->>'cost'<>'unknown' and match_venue.venue_id is not null and i.status='pending' and i.starts_at>now()
      and sportmap.team_match_possible(i,r.starts_at,r.duration)
      and not exists(select from sportmap.account_restrictions a where a.user_id in (sender.owner_id,recipient.owner_id)),false),
    'formsOpen',i.starts_at>now() and i.status in ('pending','accepted'),
    'terms',jsonb_build_object('venueId',r.venue_id,'formatId',r.format_id,'intensity',r.intensity,'duration',r.duration,'fee',r.fee)
      || case when r.rules is not null then jsonb_build_object('basketball',r.rules) else '{}'::jsonb end)
  from sportmap.sport_team_invites i
  join sportmap.team_match_revisions r on r.invite_id=i.id and r.revision=i.terms_revision
  join sportmap.sport_groups sender on sender.id=i.sender_group join sportmap.sport_groups recipient on recipient.id=i.recipient_group
  join sportmap.group_catalog(country) from_venue on from_venue.venue_id=sender.venue_id and from_venue.sport_id=sender.sport_id
  join sportmap.group_catalog(country) to_venue on to_venue.venue_id=recipient.venue_id and to_venue.sport_id=recipient.sport_id
  left join sportmap.venues v on v.id=r.venue_id left join sportmap.cities c on c.id=v.city_id
  left join sportmap.group_catalog(country) match_venue on match_venue.venue_id=r.venue_id and match_venue.sport_id=r.sport_id
  where i.id=invite and sportmap.session_location_capability(country)=1 and public.sportmap_account_access()
    and auth.uid() in (sender.owner_id,recipient.owner_id) and not sportmap.group_blocked(sender.owner_id,recipient.owner_id)
$$;

create function public.sportmap_team_match_team_v2(country text, team uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',g.name,'zone',c.zone,'sport',g.sport_id)
  from sportmap.sport_groups g join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  where g.id=team and g.owner_id=auth.uid() and g.kind='team' and g.sport_id in ('football','basketball')
    and sportmap.session_location_capability(country)=1 and public.sportmap_account_access()
$$;

create or replace function sportmap.notify_team_invite() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' and new.terms_revision is null and exists(
    select from sportmap.sport_groups g join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
    where g.id=new.sender_group and g.sport_id in ('football','basketball') and sportmap.session_location_capability(c.country_code)=1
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

create or replace function public.sportmap_propose_football_match(
  country text,request_id uuid,from_team uuid,code uuid,local_start timestamp,terms jsonb
) returns text language sql security definer set search_path='' as $$
  select public.sportmap_propose_team_match_v2(country,'football',request_id,from_team,code,local_start,terms)
$$;
create or replace function public.sportmap_update_football_match(
  country text,invite uuid,expected_revision integer,request_id uuid,operation text,local_start timestamp,terms jsonb
) returns text language sql security definer set search_path='' as $$
  select public.sportmap_update_team_match_v2(country,'football',invite,expected_revision,request_id,operation,local_start,terms)
$$;
create or replace function public.sportmap_football_match(country text,invite uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select value-'sport' from public.sportmap_team_match_v2(country,invite) value where value->>'sport'='football'
$$;

revoke all on function sportmap.valid_basketball_match_rules(jsonb,text),sportmap.valid_team_match_terms(text,text,jsonb),
  sportmap.team_match_possible(sportmap.sport_team_invites,timestamptz,integer),
  public.sportmap_propose_team_match_v2(text,text,uuid,uuid,uuid,timestamp,jsonb),
  public.sportmap_update_team_match_v2(text,text,uuid,integer,uuid,text,timestamp,jsonb),
  public.sportmap_team_match_v2(text,uuid),public.sportmap_team_match_team_v2(text,uuid)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_propose_team_match_v2(text,text,uuid,uuid,uuid,timestamp,jsonb),
  public.sportmap_update_team_match_v2(text,text,uuid,integer,uuid,text,timestamp,jsonb),
  public.sportmap_team_match_v2(text,uuid),public.sportmap_team_match_team_v2(text,uuid) to authenticated;
notify pgrst,'reload schema';
