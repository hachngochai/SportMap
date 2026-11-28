alter table sportmap.sport_group_occurrences add column publication_fingerprint bytea;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided',
    'session_expense_changed','session_expense_disputed','group_schedule_changed','group_occurrence_published'));

create function public.sportmap_group_publication(target_country text,occurrence uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',o.id,'groupId',g.id,'name',g.name,'sport',g.sport_id,'venue',g.venue_id,
    'venueName',v.name,'timeZone',c.zone,'startsAt',to_char(o.starts_at at time zone c.zone,'YYYY-MM-DD"T"HH24:MI'),
    'version',o.edit_version,'gameId',o.game_id,'capacity',g.capacity,'reserved',
    (select count(*) from sportmap.sport_group_rsvps r where r.occurrence_id=o.id and r.user_id<>g.owner_id
      and not sportmap.group_blocked(g.owner_id,r.user_id)
      and not exists(select from sportmap.account_restrictions a where a.user_id=r.user_id)),
    'hostPlays',exists(select from sportmap.sport_group_rsvps r where r.occurrence_id=o.id and r.user_id=g.owner_id),
    'pricing',case when p.version is not null then jsonb_build_object('version',p.version,'fee',p.dropin_fee,'duration',p.duration) end)
  from sportmap.sport_group_occurrences o join sportmap.sport_groups g on g.id=o.group_id
  join sportmap.group_catalog(target_country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  join sportmap.venues v on v.id=g.venue_id
  join sportmap.countries country on country.code=target_country and country.game_creation_enabled
  left join sportmap.tennis_group_terms p on p.group_id=g.id
  where o.id=occurrence and g.owner_id=auth.uid() and public.sportmap_account_access()
    and sportmap.session_location_capability(target_country)=1
    and (o.game_id is not null or (not o.cancelled and o.starts_at>now() and o.starts_at<=now()+interval '30 days'))
$$;

create function public.sportmap_publish_group_session(request_id uuid,target_country text,occurrence uuid,
  occurrence_version integer,pricing_version integer, allow_entry_reset boolean,
  target_sport_id text,location jsonb,local_start timestamp,slots integer,game_level text,game_choices jsonb,
  game_description text,game_brief jsonb,source_intent uuid,game_domain jsonb,goalkeepers integer,outfield_players integer,
  capacity jsonb,offline_guests jsonb,preset text,preset_version integer,game_name text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  o sportmap.sport_group_occurrences%rowtype;
  pricing sportmap.tennis_group_terms%rowtype;
  zone_name text;
  game_key text:='game-'||request_id;
  prior_members uuid[];
  hold_seats boolean;
  outcome text;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(target_country) is distinct from 1
    then return 'forbidden'; end if;
  if request_id is null or occurrence_version is null or allow_entry_reset is null or source_intent is not null
    or not sportmap.valid_session_capacity(capacity) or not sportmap.valid_session_brief(target_sport_id,game_brief)
    then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array(request_id,target_country,occurrence,occurrence_version,pricing_version,allow_entry_reset,
    target_sport_id,location,local_start,slots,game_level,game_choices,game_description,game_brief,game_domain,
    goalkeepers,outfield_players,capacity,offline_guests,preset,preset_version,game_name)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select s.* into g from sportmap.sport_group_occurrences x join sportmap.sport_groups s on s.id=x.group_id
    join sportmap.group_catalog(target_country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id
    join sportmap.countries co on co.code=target_country and co.game_creation_enabled
    where x.id=occurrence and s.owner_id=actor for update of s;
  if not found then return 'forbidden'; end if;
  select * into o from sportmap.sport_group_occurrences x where x.id=occurrence for update;
  if o.game_id is not null then return case when o.game_id=game_key and o.publication_fingerprint=fingerprint
    then 'created' else 'stale_group_occurrence' end; end if;
  if o.edit_version is distinct from occurrence_version or o.cancelled or o.starts_at<=clock_timestamp()
    then return 'stale_group_occurrence'; end if;
  if exists(select from sportmap.games x where x.id=game_key) then return 'invalid'; end if;
  select c.zone into zone_name from sportmap.group_catalog(target_country) c where c.venue_id=g.venue_id and c.sport_id=g.sport_id;
  if g.sport_id is distinct from target_sport_id or location is distinct from jsonb_build_object('kind','catalog','venueId',g.venue_id)
    or date_trunc('minute',o.starts_at at time zone zone_name) is distinct from local_start then return 'stale_group_occurrence'; end if;

  select * into pricing from sportmap.tennis_group_terms p where p.group_id=g.id;
  if pricing.version is distinct from pricing_version then return 'stale_group_occurrence'; end if;
  if pricing.version is not null then
    game_brief:=(game_brief-'cost'-'amount'-'unit'-'minimum'-'maximum')
      ||jsonb_build_object('duration',pricing.duration)
      ||case when pricing.dropin_fee is null then '{"cost":"unknown"}'::jsonb
        when pricing.dropin_fee=0 then '{"cost":"free"}'::jsonb
        else jsonb_build_object('cost','estimate','amount',pricing.dropin_fee,'unit','person') end;
  end if;
  select coalesce(array_agg(r.user_id),'{}'::uuid[]) into prior_members
    from sportmap.sport_group_rsvps r join sportmap.sport_group_members m on m.group_id=r.group_id and m.user_id=r.user_id
    where r.occurrence_id=o.id and r.user_id<>actor and m.approved and not sportmap.group_blocked(actor,r.user_id)
      and not exists(select from sportmap.account_restrictions a where a.user_id=r.user_id);
  -- A private RSVP cannot supply public pairing consent, a quota position or a scoped rating.
  hold_seats:=goalkeepers is null and coalesce(game_brief#>>'{pickleball,mode}','')<>'fixed'
    and not coalesce((game_brief#>'{pickleball,acceptsNr}')='false'::jsonb,false)
    and not coalesce(target_sport_id='pickleball' and game_domain->>'requirement'='range',false)
    and slots>cardinality(prior_members);
  if cardinality(prior_members)>0 and not hold_seats and not allow_entry_reset then return 'group_entries_need_review'; end if;

  begin
    outcome:=public.sportmap_create_preset_session(request_id,target_country,target_sport_id,location,local_start,slots,game_level,
      game_choices,game_description,game_brief,null,game_domain,goalkeepers,outfield_players,capacity,offline_guests,preset,preset_version,game_name);
    if outcome is distinct from 'created' then raise sqlstate 'SM541'; end if;
    if hold_seats and cardinality(prior_members)>0 then
      insert into sportmap.participations(game_id,player_id,status,offer_expires_at,group_occurrence_id)
        select game_key,member,'needs_reconfirmation',least(o.starts_at,clock_timestamp()+interval '24 hours'),o.id
        from unnest(prior_members) member;
      update sportmap.games x set open_slots=x.open_slots-cardinality(prior_members) where x.id=game_key;
    end if;
    update sportmap.sport_group_occurrences x set game_id=game_key,edit_version=o.edit_version+1,
      publication_fingerprint=fingerprint where x.id=o.id;
    delete from sportmap.sport_group_rsvps r where r.occurrence_id=o.id;
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      select member,'group_occurrence_published','/games/'||game_key||'/join'||case when hold_seats then '?group=reconfirm' else '' end,
        'group-occurrence-published:'||o.id||':'||member from unnest(prior_members) member on conflict do nothing;
    return 'created';
  exception when sqlstate 'SM541' then return coalesce(outcome,'invalid'); end;
end
$$;

-- Already linked V4/V5 pilot rows remain readable and an earlier successful
-- publication still has an idempotent response. New rows use the typed form.
create or replace function public.sportmap_publish_group_occurrence(country text,occurrence uuid)
returns text language sql stable security definer set search_path='' as $$
  select case when public.sportmap_group_publication(country,occurrence)->>'gameId' is not null then 'saved' else 'unavailable' end
$$;

alter function public.sportmap_set_group_rsvp_v2(text,uuid,boolean,integer) set schema sportmap;
alter function sportmap.sportmap_set_group_rsvp_v2(text,uuid,boolean,integer) rename to group_rsvp_before_typed_publication;
create function public.sportmap_set_group_rsvp_v2(country text,occurrence uuid,attending boolean,expected_revision integer)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  o sportmap.sport_group_occurrences%rowtype;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  select s.* into g from sportmap.sport_group_occurrences x join sportmap.sport_groups s on s.id=x.group_id
    join sportmap.group_catalog(country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id where x.id=occurrence for update of s;
  if not found then return 'unavailable'; end if;
  select * into o from sportmap.sport_group_occurrences x where x.id=occurrence;
  if o.publication_fingerprint is not null and (attending or actor=g.owner_id) then return 'unavailable'; end if;
  return sportmap.group_rsvp_before_typed_publication(country,occurrence,attending,expected_revision);
end
$$;

create or replace function sportmap.group_occurrences_summary(target_group uuid, viewer uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_agg(jsonb_build_object(
    'id',o.id,'editVersion',o.edit_version,'startsAt',coalesce(g.starts_at,o.starts_at),
    'cancelled',o.cancelled or coalesce(g.status='cancelled',false),'typed',o.publication_fingerprint is not null,
    'count',case when g.id is not null then u.held_allocations+c.host_plays::int
      else (select count(*) from sportmap.sport_group_rsvps r where r.occurrence_id=o.id) end,
    'capacity',c.participant_limit,'revision',g.schedule_revision,'gameId',g.id,
    'needsReconfirmation',p.status='needs_reconfirmation',
    'mine',case when g.id is not null then
      case when g.host_user_id=viewer then c.host_plays else coalesce(p.status='confirmed',false) end
      else exists(select from sportmap.sport_group_rsvps r where r.occurrence_id=o.id and r.user_id=viewer) end
  ) order by coalesce(g.starts_at,o.starts_at),o.id)
  from sportmap.sport_group_occurrences o left join sportmap.games g on g.id=o.game_id
  left join sportmap.session_capacity c on c.game_id=g.id
  left join lateral sportmap.session_slot_usage(g.id) u on g.id is not null
  left join sportmap.participations p on p.game_id=g.id and p.player_id=viewer
  where o.group_id=target_group and coalesce(g.starts_at,o.starts_at)>now()
$$;

-- The same review route also serves held group members in sports that do not
-- offer activity subgroups. For those sports only a viewer's own entry is read.
create or replace function public.sportmap_activity_group_status(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('status',p.status,'selected',own.group_id,'groups',(
    select coalesce(jsonb_agg(jsonb_build_object('id',option->>'id','available',
      sportmap.activity_group_has_room(g,(option->>'id')::uuid,auth.uid())) order by ordinal),'[]'::jsonb)
    from jsonb_array_elements(sportmap.session_activity_groups(g)) with ordinality c(option,ordinal)
  ))
  from sportmap.games g join sportmap.venues v on v.id=g.venue_id
  left join sportmap.participations p on p.game_id=g.id and p.player_id=auth.uid()
  left join sportmap.activity_group_selections own on own.game_id=g.id and own.player_id=auth.uid()
  where g.id=target_game and g.status='open' and g.starts_at>now() and v.is_public and g.host_user_id<>auth.uid()
    and (sportmap.is_activity_session(g) or p.player_id is not null) and public.sportmap_account_access()
    and sportmap.guest_seats_enabled(g) and not sportmap.group_blocked(auth.uid(),g.host_user_id)
$$;

revoke all on function public.sportmap_publish_group_session(uuid,text,uuid,integer,integer,boolean,text,jsonb,timestamp,integer,text,jsonb,text,
  jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text), public.sportmap_group_publication(text,uuid),
  sportmap.group_rsvp_before_typed_publication(text,uuid,boolean,integer),public.sportmap_set_group_rsvp_v2(text,uuid,boolean,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_publish_group_session(uuid,text,uuid,integer,integer,boolean,text,jsonb,timestamp,integer,text,jsonb,text,
  jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text),public.sportmap_group_publication(text,uuid),
  public.sportmap_set_group_rsvp_v2(text,uuid,boolean,integer) to authenticated;
notify pgrst,'reload schema';
