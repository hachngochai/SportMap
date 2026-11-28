-- Membership terms describe a period. Public session terms describe one visit.
-- Keeping those separate lets a member skip a session without leaving the club.
create table sportmap.tennis_group_terms (
  group_id uuid primary key references sportmap.sport_groups on delete cascade,
  version integer not null check(version>0),
  period text check(period in ('month','quarter')),
  member_fee integer check(member_fee>=0),
  dropin_fee integer check(dropin_fee between 0 and 5000000),
  duration integer not null check(duration between 15 and 720),
  check((period is null)=(member_fee is null))
);
alter table sportmap.tennis_group_terms enable row level security;
revoke all on sportmap.tennis_group_terms from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_tennis_group_terms(country text,target_group uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('version',coalesce(t.version,0),'period',t.period,'memberFee',t.member_fee,
    'dropinFee',t.dropin_fee,'duration',coalesce(t.duration,90),'editable',m.user_id=g.owner_id)
  from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  join sportmap.sport_group_members m on m.group_id=g.id and m.user_id=auth.uid() and m.approved
  left join sportmap.tennis_group_terms t on t.group_id=g.id
  where g.id=target_group and g.sport_id='tennis' and g.kind in ('regular','club')
    and public.sportmap_account_access() and not sportmap.group_blocked(m.user_id,g.owner_id)
    and sportmap.session_location_capability(country)=1
$$;

create function public.sportmap_save_tennis_group_terms(
  country text,target_group uuid,expected_version integer,request_id uuid,
  chosen_period text,member_price integer,dropin_price integer,slot_duration integer
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  receipt sportmap.session_write_receipts%rowtype;
  current_version integer;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'forbidden'; end if;
  if request_id is null or expected_version is null or expected_version not between 0 and 2147483646
    or (chosen_period is null)<>(member_price is null) or chosen_period not in ('month','quarter')
    or member_price<0 or dropin_price not between 0 and 5000000 or slot_duration is null or slot_duration not between 15 and 720
  then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('tennis-group-terms',country,target_group,expected_version,
    chosen_period,member_price,dropin_price,slot_duration)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  perform from sportmap.sport_groups g join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
    where g.id=target_group and g.owner_id=actor and g.sport_id='tennis' and g.kind in ('regular','club') for update of g;
  if not found then return 'forbidden'; end if;
  select * into receipt from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_save_tennis_group_terms.request_id;
  if found then return case when receipt.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  select t.version into current_version from sportmap.tennis_group_terms t where t.group_id=target_group;
  if coalesce(current_version,0)<>expected_version then return 'stale'; end if;
  insert into sportmap.tennis_group_terms values(target_group,expected_version+1,chosen_period,member_price,dropin_price,slot_duration)
    on conflict(group_id) do update set version=excluded.version,period=excluded.period,member_fee=excluded.member_fee,
      dropin_fee=excluded.dropin_fee,duration=excluded.duration;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

create or replace function public.sportmap_publish_group_occurrence(country text, occurrence uuid) returns text
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  target sportmap.sport_groups%rowtype;
  event sportmap.sport_group_occurrences%rowtype;
  kind sportmap.sports%rowtype;
  new_game text := 'group-game-'||occurrence::text;
  occupied integer;
  plays boolean;
  pricing sportmap.tennis_group_terms%rowtype;
  brief jsonb:='{}';
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1
  then return 'unavailable'; end if;

  select g.* into target from sportmap.sport_group_occurrences o
  join sportmap.sport_groups g on g.id=o.group_id
  join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  join sportmap.countries co on co.code=country and co.game_creation_enabled
  where o.id=occurrence and g.owner_id=actor for update of g;
  if not found then return 'unavailable'; end if;
  select * into event from sportmap.sport_group_occurrences o where o.id=occurrence for update;
  if event.game_id is not null then return 'saved'; end if;
  if event.cancelled or event.starts_at<=now() or event.starts_at>now()+interval '30 days' then return 'unavailable'; end if;

  -- Use the existing creation lock and upper bound for one account's public sessions.
  perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:'||actor,0));
  if (select count(*) from sportmap.games g where g.host_user_id=actor and g.status='open' and g.starts_at>now())>=20
  then return 'limited'; end if;
  select count(*)::int, coalesce(bool_or(r.user_id=actor),false)
    into occupied,plays from sportmap.sport_group_rsvps r where r.occurrence_id=occurrence;
  if occupied>target.capacity then return 'full'; end if;
  select * into kind from sportmap.sports where id=target.sport_id;
  if target.sport_id='tennis' then
    select * into pricing from sportmap.tennis_group_terms p where p.group_id=target.id;
    if found then
      brief:=jsonb_build_object('duration',pricing.duration)
        || case when pricing.dropin_fee is null then '{"cost":"unknown"}'::jsonb
        when pricing.dropin_fee=0 then '{"cost":"free"}'::jsonb
        else jsonb_build_object('cost','estimate','amount',pricing.dropin_fee,'unit','person') end;
    end if;
  end if;

  insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id,brief)
    values(new_game,target.sport_id,target.venue_id,'Buổi nhóm · '||kind.name_vi,'Group session · '||kind.name_en,
      event.starts_at,target.capacity-occupied,'all',0,'open',actor,brief);
  insert into sportmap.session_capacity(game_id,participant_limit,simultaneous,host_plays,creation_fingerprint)
    values(new_game,target.capacity,target.capacity,plays,sha256(convert_to('group:'||occurrence::text,'UTF8')));
  insert into sportmap.participations(game_id,player_id,status,group_occurrence_id)
    select new_game,r.user_id,'confirmed',occurrence from sportmap.sport_group_rsvps r
    where r.occurrence_id=occurrence and r.user_id<>actor;
  delete from sportmap.sport_group_rsvps where occurrence_id=occurrence;
  update sportmap.sport_group_occurrences set game_id=new_game where id=occurrence;
  return 'saved';
end
$$;

revoke all on function public.sportmap_tennis_group_terms(text,uuid),
  public.sportmap_save_tennis_group_terms(text,uuid,integer,uuid,text,integer,integer,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_tennis_group_terms(text,uuid),
  public.sportmap_save_tennis_group_terms(text,uuid,integer,uuid,text,integer,integer,integer)
  to authenticated;
notify pgrst,'reload schema';
