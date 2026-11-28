-- Additive fixes for availability, recommendation relevance, Live and feedback.

begin;

create or replace function sportmap.weekly_minute_ranges(schedule jsonb) returns int4multirange
language sql immutable strict set search_path='' as $$
  with intervals as (
    select (day - 1) * 1440 + start as lo,
           (day - 1) * 1440 + "end" + case when overnight then 1440 else 0 end as hi
      from jsonb_to_recordset(schedule->'intervals') as i(day int, start int, "end" int, overnight boolean)
  )
  select coalesce(range_agg(int4range(lo + shift, hi + shift) * int4range(0,10080)), '{}'::int4multirange)
    from intervals cross join (values (0),(-10080)) as weeks(shift)
$$;

create or replace function sportmap.availability_overlap(first_schedule jsonb, second_schedule jsonb, anchor timestamptz default now())
returns text language plpgsql stable set search_path='' as $$
declare
  first_zone text := first_schedule->>'timeZone';
  second_zone text := second_schedule->>'timeZone';
  first_minutes int4multirange;
  second_minutes int4multirange;
  shifted_minutes int4multirange;
  window_start timestamptz := date_trunc('minute',anchor,'UTC');
  window_end timestamptz := window_start + interval '168 hours';
  first_offset interval;
  second_offset interval;
  delta_minutes integer;
begin
  if first_schedule is null or second_schedule is null or not sportmap.valid_weekly_availability(first_schedule)
    or not sportmap.valid_weekly_availability(second_schedule) then return 'unknown'; end if;
  if (first_schedule->>'flexible')::boolean or (second_schedule->>'flexible')::boolean then return 'overlap'; end if;
  first_minutes := sportmap.weekly_minute_ranges(first_schedule);
  second_minutes := sportmap.weekly_minute_ranges(second_schedule);
  if isempty(first_minutes) or isempty(second_minutes) then return 'none'; end if;
  if first_zone = second_zone and isempty(first_minutes * second_minutes) then return 'none'; end if;

  -- In a week with constant offsets each local minute occurs once. Probe
  -- throughout the window to detect timezone transitions (including non-hour
  -- shifts), then translate the second schedule into the first zone's week.
  first_offset := (window_start at time zone first_zone) - (window_start at time zone 'UTC');
  second_offset := (window_start at time zone second_zone) - (window_start at time zone 'UTC');
  if window_start >= '1970-01-01 UTC'::timestamptz
    and mod(extract(epoch from first_offset),60)=0 and mod(extract(epoch from second_offset),60)=0
    and not exists (
      select from generate_series(1,14) as step(n)
      cross join lateral (select window_start + n * interval '12 hours' as instant) t
      where (instant at time zone first_zone) - (instant at time zone 'UTC') <> first_offset
        or (instant at time zone second_zone) - (instant at time zone 'UTC') <> second_offset
    ) then
    delta_minutes := (extract(epoch from first_offset - second_offset) / 60)::int;
    if delta_minutes = 0 then
      return case when isempty(first_minutes * second_minutes) then 'none' else 'overlap' end;
    end if;

    select coalesce(range_agg(int4range(lower(r)+delta_minutes+shift,upper(r)+delta_minutes+shift)
      * int4range(0,10080)), '{}'::int4multirange) into shifted_minutes
    from unnest(second_minutes) r cross join (values (-10080),(0),(10080)) as weeks(shift);
    return case when isempty(first_minutes * shifted_minutes) then 'none' else 'overlap' end;
  end if;

  -- Compare real instants when a wall time can be skipped or occur twice.
  if exists (
    select from generate_series(window_start,window_end-interval '1 minute',interval '1 minute') tick
    cross join lateral (select tick at time zone first_zone as a, tick at time zone second_zone as b) wall
    where ((extract(isodow from a)::int-1)*1440 + extract(hour from a)::int*60 + extract(minute from a)::int) <@ first_minutes
      and ((extract(isodow from b)::int-1)*1440 + extract(hour from b)::int*60 + extract(minute from b)::int) <@ second_minutes
  ) then return 'overlap'; end if;
  return 'none';
end $$;

create or replace function public.sportmap_v6_recommendations(country text, expected text, anchored_at timestamptz,
  after_rank integer default null, after_time timestamptz default null, after_id text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); context jsonb; results jsonb; tick timestamptz:=statement_timestamp();
begin
  context:=public.sportmap_v6_recommendation_context();
  if context is null or context->>'eligible'<>'true' then return '{"status":"unavailable"}'; end if;
  if context->>'revision' is distinct from expected then return '{"status":"stale"}'; end if;
  if anchored_at is null or anchored_at<tick-interval '10 minutes' or anchored_at>tick+interval '5 seconds'
    or ((after_rank is null or after_time is null or after_id is null) and (after_rank is not null or after_time is not null or after_id is not null))
    or char_length(after_id)>160 then return '{"status":"stale"}'; end if;

  with eligible as (
    select g.id,g.starts_at,g.sport_id,g.sport_domain,g.game_choices,g.brief,p.weekly_availability,ps.sport_domains,
      (ps.sport_id is not null) as preferred,
      coalesce(g.sport_id=any(prefs.less_sports),false) as lower,
      case prefs.goal
        when 'group' then exists(select from sportmap.sport_group_occurrences o where o.game_id=g.id and not o.cancelled)
        when 'beginner-friendly' then g.sport_domain->>'requirement'='newcomers'
        when 'social' then g.sport_domain->>'purpose'='social'
        when 'practice' then g.sport_domain->>'purpose'='practice'
      end as goal,
      case when ps.preference is not null and s.profile_field is not null then ps.preference=g.game_choices->>s.profile_field end as style,
      -- The discovery matcher filters out both incomparable and rejected rows.
      -- Here the rating is already scoped to the plan's rating type, so only a
      -- comparable declaration outside the individual bounds counts as false.
      case when jsonb_typeof(g.brief#>'{pickleball,teamRule,minimum}')='number'
             and jsonb_typeof(g.brief#>'{pickleball,teamRule,maximum}')='number'
        then rating.value_milli between (g.brief#>>'{pickleball,teamRule,minimum}')::numeric
          and (g.brief#>>'{pickleball,teamRule,maximum}')::numeric
      end as scoped_rating
    from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id and c.country_code=country
    join sportmap.discovery_game_locations v on v.city_id=c.id
    join sportmap.games g on g.venue_id=v.id
    join sportmap.sports s on s.id=g.sport_id
    left join sportmap.player_sports ps on ps.user_id=p.user_id and ps.sport_id=g.sport_id
    left join sportmap.v6_preferences prefs on prefs.user_id=p.user_id
    left join sportmap.pickleball_ratings rating on rating.user_id=p.user_id and g.sport_id='pickleball'
      and rating.rating_type=g.brief#>>'{pickleball,ratingType}'
    where p.user_id=actor and g.status='open' and g.open_slots>0 and g.accepts_requests
      and g.starts_at>=greatest(anchored_at,tick) and g.starts_at<anchored_at+interval '30 days'
      and g.host_user_id is distinct from actor
      and not sportmap.group_blocked(actor,g.host_user_id)
      and not exists(select from sportmap.account_restrictions r where r.user_id=g.host_user_id)
      and not exists(select from sportmap.participations x where x.game_id=g.id and x.player_id=actor
        and x.status not in ('withdrawn','rejected','expired'))
  ), features as (
    select e.id,e.starts_at,e.preferred,e.lower,e.goal,
      sportmap.v6_schedule_fit(e.weekly_availability,e.starts_at) as schedule_match,
      case when e.sport_id='pickleball' and e.brief ? 'pickleball'
          and (e.sport_domain->>'systemId'='dupr.entered' or jsonb_typeof(e.brief#>'{pickleball,teamRule}')='object')
        then e.scoped_rating else flags.level_match end as level_match,
      coalesce(flags.format_match, case when e.sport_id in ('badminton','pickleball','tennis','billiards') then e.style end) as format_match,
      flags.pace_match, e.style
    from eligible e cross join lateral sportmap.v6_assessment_signals(e.sport_id,e.sport_domain,e.game_choices,e.brief,e.sport_domains) flags
  ), ranked as (
    select id,starts_at, (case when preferred then 8 else 0 end + case when schedule_match then 5 else 0 end
      + case when level_match then 5 when level_match=false then -3 else 0 end
      + case when format_match then 3 else 0 end + case when pace_match then 3 else 0 end
      + case when goal then 2 else 0 end + case when style then 1 else 0 end - case when lower then 14 else 0 end) as rank,
      (array_remove(array[case when level_match then 'level' end,case when schedule_match then 'schedule' end,
        case when pace_match then 'pace' end,case when format_match then 'format' end,
        case when preferred then 'sport' end,case when goal then 'goal' end,'area'],null))[1:2] as reasons
    from features
  ), page as (
    select * from ranked where after_rank is null or (-rank,starts_at,id)>(-after_rank,after_time,after_id)
    order by rank desc,starts_at,id limit 5
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'startsAt',to_char(starts_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'rank',rank,'reasons',reasons) order by rank desc,starts_at,id),'[]') into results from page;
  return jsonb_build_object('status','ok','results',results);
end $$;

create or replace function public.sportmap_v6_live_snapshot(scope text, target text, cards text[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); stamp timestamptz:=statement_timestamp();
  update_unread int; game_unread int; inbox text; fingerprint text; newest text; rights text;
  permitted boolean:=true; slots jsonb; catalog text;
begin
  if not exists(select from sportmap.v6_capability where enabled and live_enabled) then return '{"status":"disabled"}'; end if;
  if not sportmap.v6_live_session() then return '{"status":"session"}'; end if;
  if coalesce(scope,'') not in ('inbox','activity','home','game','game-chat','direct-chat','feedback','session')
    or coalesce(cardinality(cards),0)>24 or (scope<>'home' and coalesce(cardinality(cards),0)>0)
    or exists(select from unnest(cards) as watch(game_id) where game_id is null or game_id !~ '^[a-zA-Z0-9-]{1,80}$')
    or (scope in ('game','game-chat') and coalesce(target,'') !~ '^[a-zA-Z0-9-]{1,80}$')
    or (scope='direct-chat' and coalesce(target,'') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$') then return '{"status":"invalid"}'; end if;

  select count(*) into game_unread from (select from sportmap.game_inbox where recipient_id=actor and read_at is null limit 100) items;
  select count(*) into update_unread from (select from sportmap.user_notifications where recipient_id=actor and read_at is null limit 100) items;
  if scope in ('inbox','activity','home') then
    inbox:=md5(jsonb_build_array(game_unread,update_unread,
      (select max(event_id) from sportmap.game_inbox where recipient_id=actor),
      (select max(id) from sportmap.user_notifications where recipient_id=actor),
      (select jsonb_agg(to_jsonb(i) order by i.id) from (
        select id,status from sportmap.player_invites where actor in (sender_id,recipient_id) order by created_at desc,id limit 30
      ) i))::text);
  end if;
  case scope
    when 'home' then
      select coalesce(r.revision,0)::text into catalog
      from sportmap.player_profiles p left join sportmap.v6_catalog_revisions r on r.city_id=p.city_id where p.user_id=actor;
      select coalesce(jsonb_object_agg(requested.game_id,case when detail.state is not null then
        jsonb_build_object('openSlots',detail.open_slots,'state',detail.state,'acceptsRequests',detail.accepts_requests) end),'{}') into slots
      from unnest(coalesce(cards,'{}')) as requested(game_id)
      left join sportmap.games g on g.id=requested.game_id and not sportmap.group_blocked(actor,g.host_user_id)
        and not exists(select from sportmap.account_restrictions r where r.user_id=g.host_user_id)
      left join lateral sportmap.public_game(g.id) detail on true;
      fingerprint:=md5(public.sportmap_v6_explore_activity()::text);
    when 'activity' then fingerprint:=sportmap.v6_live_activity(actor);
    when 'game' then
      select md5(jsonb_build_array(d.state,d.open_slots,d.accepts_requests,d.schedule_revision,d.title,
        p.status,p.offer_expires_at>stamp,
        case when g.host_user_id=actor and d.starts_at>stamp and g.status='open' then (
          select md5(string_agg(q.player_id::text||':'||q.requested_at::text,',' order by q.player_id))
          from sportmap.participations q where q.game_id=g.id and q.status='pending'
        ) end)::text) into fingerprint
      from sportmap.public_game(target) d
      join sportmap.games g on g.id=target
      left join sportmap.participations p on p.game_id=target and p.player_id=actor;
      permitted:=fingerprint is not null;
    when 'game-chat' then
      permitted:=sportmap.can_read_game_chat(target,actor);
      if permitted then
        select max(id)::text,md5(coalesce(string_agg(id::text,',' order by id),'')) into newest,fingerprint
        from (select m.id from sportmap.game_messages m where m.game_id=target
          and not sportmap.group_blocked(actor,m.sender_id) order by m.id desc limit 50) visible;
        select md5(coalesce(string_agg(i.id::text,',' order by i.id),''))
          into rights from sportmap.player_invites i where i.status='blocked' and actor in (i.sender_id,i.recipient_id);
      end if;
    when 'direct-chat' then
      permitted:=sportmap.can_read_direct_chat(target::uuid,actor);
      if permitted then
        select max(id)::text,md5(coalesce(string_agg(id::text,',' order by id),'')) into newest,fingerprint
        from (select m.id from sportmap.player_messages m where m.invite_id=target::uuid order by m.id desc limit 50) visible;
        select status into rights from sportmap.player_invites where id=target::uuid;
      end if;
    when 'inbox' then fingerprint:=inbox;
    when 'feedback' then fingerprint:=sportmap.v6_feedback_live_revision(actor);
    else null;
  end case;
  return jsonb_build_object('status','ok','observedAt',floor(extract(epoch from stamp)*1000),'unread',least(game_unread+update_unread,100),
    'access',permitted,'revision',fingerprint,'rights',rights,'latest',newest,'inbox',inbox,'catalog',catalog,'slots',slots);
end $$;

create function public.sportmap_v6_feedback_list_v2(operator_view boolean, before_id uuid,
  focus_id uuid, before_submitted_at timestamptz)
returns jsonb language sql stable security definer set search_path='' as $$
  with allowed as (
    select operator_view as admin from (select 1) guard
    where sportmap.v6_feedback_open() and public.sportmap_account_access()
      and operator_view is not null and (not operator_view or (sportmap.v6_live_session() and public.sportmap_is_admin()))
      and (before_submitted_at is null or (before_id is not null and isfinite(before_submitted_at)))
  ), cursor_value as (
    select a.admin, coalesce(before_submitted_at, (
      select x.submitted_at from sportmap.v6_feedback x where x.id=before_id and (a.admin or x.author=auth.uid())
    )) as submitted_at from allowed a
  ), page as (
    select f.*, c.admin from cursor_value c join sportmap.v6_feedback f on c.admin or f.author=auth.uid()
    where (focus_id is null or f.id=focus_id)
      and (before_id is null or (f.submitted_at,f.id) < (c.submitted_at,before_id))
    order by f.submitted_at desc,f.id desc limit 26
  ), displayed as (select * from page order by submitted_at desc,id desc limit 25)
  select jsonb_build_object('rows',coalesce((
    select jsonb_agg(jsonb_build_object('id',p.id,'message',p.message,'kind',p.kind,'status',p.status,
      'reply',p.reply,'submittedAt',p.submitted_at,'hasImage',exists(select from sportmap.v6_feedback_images i where i.id=p.id),
      'context',p.context)
      || case when p.admin then jsonb_build_object('revision',p.revision,'assignedTo',p.assigned_to,
        'tags',p.tags,'mergedInto',p.merged_into,'guest',p.author is null,
        'contact',case when p.contact then coalesce(p.guest_email,(select email from auth.users where id=p.author)) end,
        'audit',(select coalesce(jsonb_agg(jsonb_build_object('createdAt',h.created_at,'change',h.change,'note',h.note,
          'actor',(select email from auth.users where id=h.actor))
          order by h.id desc),'[]') from (
          select id,created_at,change,note,actor from sportmap.v6_feedback_audit h where h.ticket_id=p.id order by h.id desc limit 10
        ) h)) else '{}'::jsonb end
      order by p.submitted_at desc,p.id desc) from displayed p
  ),'[]'), 'next',case when (select count(*) from page)>25 then (select id from displayed order by submitted_at,id limit 1) end,
    'nextSubmittedAt',case when (select count(*) from page)>25 then (select submitted_at from displayed order by submitted_at,id limit 1) end,
    'cursorExpired',before_id is not null and (select submitted_at is null from cursor_value),
    'assignees',case when operator_view then (select coalesce(jsonb_agg(jsonb_build_object('id',a.user_id,'label',coalesce(u.email,a.user_id::text)) order by u.email,a.user_id),'[]')
      from sportmap.administrators a join auth.users u on u.id=a.user_id where not exists(
        select from sportmap.account_restrictions r where r.user_id=a.user_id)) else '[]'::jsonb end)
  where exists(select from allowed)
$$;

revoke all on function public.sportmap_v6_feedback_list_v2(boolean,uuid,uuid,timestamptz)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_v6_feedback_list_v2(boolean,uuid,uuid,timestamptz) to authenticated;

create or replace function public.sportmap_v6_feedback_list(operator_view boolean, before_id uuid default null, focus_id uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
  select public.sportmap_v6_feedback_list_v2(operator_view,before_id,focus_id,null)
$$;

create or replace function sportmap.v6_feedback_live_revision(actor uuid) returns text
language sql stable set search_path='' as $$
  select md5(jsonb_build_array(count(*),max(submitted_at),max(published_at))::text)
  from sportmap.v6_feedback where author=actor and sportmap.v6_feedback_open()
  having sportmap.v6_feedback_open()
$$;

create or replace function public.sportmap_v6_feedback_image(ticket_id uuid)
returns text language sql stable security definer set search_path='' as $$
  select encode(i.png,'base64') from sportmap.v6_feedback_images i join sportmap.v6_feedback f on f.id=i.id
  where i.id=ticket_id and sportmap.v6_feedback_open() and public.sportmap_account_access()
    and (f.author=auth.uid() or (sportmap.v6_live_session() and public.sportmap_is_admin()))
$$;

create or replace function public.sportmap_v6_triage_feedback(ticket_id uuid, expected integer, status_value text,
  assignee uuid, tags_value text[], merge_target uuid, note_value text, reply_value text)
returns text language plpgsql security definer set search_path='' as $$
declare ticket sportmap.v6_feedback; target sportmap.v6_feedback; note_text text:=nullif(btrim(note_value),'');
  reply_text text:=nullif(btrim(reply_value),'');
begin
  if not sportmap.v6_feedback_open() or not sportmap.v6_live_session()
    or not public.sportmap_is_admin() then return 'forbidden'; end if;
  if ticket_id is null or expected is null or coalesce(status_value,'') not in ('new','triaged','in_progress','resolved','declined')
    or ticket_id=merge_target or (merge_target is not null and status_value<>'resolved')
    or coalesce(cardinality(tags_value),7)>6 or exists(select from unnest(tags_value) tag where tag is null or tag !~ '^[a-z0-9][a-z0-9-]{0,39}$')
    or char_length(note_text)>1500 or char_length(reply_text)>1500
    or (assignee is not null and not exists(select from sportmap.administrators a where a.user_id=assignee
      and not exists(select from sportmap.account_restrictions r where r.user_id=assignee))) then return 'invalid'; end if;
  perform 1 from sportmap.v6_feedback where id in (ticket_id,merge_target) order by id for update;
  select * into ticket from sportmap.v6_feedback where id=ticket_id;
  if not found then return 'invalid'; end if;
  if ticket.revision<>expected then return 'conflict'; end if;
  if merge_target is not null then
    select * into target from sportmap.v6_feedback where id=merge_target;
    if not found or target.merged_into is not null or exists(select from sportmap.v6_feedback where merged_into=ticket_id)
      then return 'invalid'; end if;
  end if;
  if (ticket.status,ticket.assigned_to,ticket.tags,ticket.merged_into,ticket.reply) is not distinct from
    (status_value,assignee,tags_value,merge_target,reply_text) and note_text is null then return 'saved'; end if;
  update sportmap.v6_feedback set status=status_value,assigned_to=assignee,tags=tags_value,merged_into=merge_target,
    reply=reply_text,updated_at=clock_timestamp(),revision=revision+1,
    published_at=case when ticket.status is distinct from status_value or ticket.reply is distinct from reply_text
      then clock_timestamp() else published_at end where id=ticket_id;
  insert into sportmap.v6_feedback_audit(ticket_id,actor,change,note) values(ticket_id,auth.uid(),
    jsonb_build_object('from',ticket.status,'to',status_value,'assignee',assignee,'tags',tags_value,
      'mergedInto',merge_target,'replyChanged',ticket.reply is distinct from reply_text),note_text);
  return 'saved';
end $$;

create or replace function public.sportmap_v6_delete_feedback(ticket_id uuid, expected integer, reason_value text)
returns text language plpgsql security definer set search_path='' as $$
begin
  if not sportmap.v6_feedback_open() or not sportmap.v6_live_session()
    or not public.sportmap_is_admin() then return 'forbidden'; end if;
  if coalesce(char_length(btrim(reason_value)),0) not between 3 and 160 then return 'invalid'; end if;
  delete from sportmap.v6_feedback where id=ticket_id and revision=expected;
  if not found then return 'conflict'; end if;
  insert into sportmap.admin_audit(actor,operation,target,reason) values(auth.uid(),'delete_feedback',ticket_id::text,btrim(reason_value));
  return 'saved';
end $$;

create index v6_feedback_limits_hour_idx on sportmap.v6_feedback_limits(hour_start);

-- Hourly rate counters expire independently of the reviewed ticket retention.
create function public.sportmap_purge_feedback_limits() returns integer
language plpgsql security definer set search_path='' as $$
declare removed integer;
begin
  delete from sportmap.v6_feedback_limits where hour_start<statement_timestamp()-interval '24 hours';
  get diagnostics removed = row_count;
  return removed;
end $$;
revoke all on function public.sportmap_purge_feedback_limits() from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_purge_feedback_limits() to sportmap_jobs;

create or replace function sportmap.v6_purge_feedback(retention_days integer) returns integer
language plpgsql security definer set search_path='' as $$
declare removed integer;
begin
  if retention_days is null or retention_days not between 7 and 730 then raise invalid_parameter_value; end if;
  delete from sportmap.v6_feedback where submitted_at<statement_timestamp()-make_interval(days=>retention_days);
  get diagnostics removed = row_count;
  perform public.sportmap_purge_feedback_limits();
  return removed;
end $$;

create or replace function sportmap.sport_domain_matches(candidate jsonb,filter jsonb) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare wanted jsonb:=filter->'assessment'; item record; actual numeric;
begin
 if filter is null then return true; end if;
 if jsonb_typeof(filter->'includeUnclassified') is distinct from 'boolean' or not sportmap.valid_sport_assessment(wanted->>'sportId',wanted,'game') then return false; end if;
 if candidate is null then return (filter->>'includeUnclassified')::boolean; end if;
 if candidate->'sportId' is distinct from wanted->'sportId' or candidate->'version' is distinct from wanted->'version'
  or candidate->'disciplineId' is distinct from wanted->'disciplineId' or candidate->'formatId' is distinct from wanted->'formatId' then return false; end if;
 if wanted ? 'systemId' and candidate->>'requirement'<>'any' then
  if candidate->>'requirement'='unknown' then
   if not (filter->>'includeUnclassified')::boolean or (candidate ? 'systemId' and (
    candidate->'systemId' is distinct from wanted->'systemId' or candidate->'systemVersion' is distinct from wanted->'systemVersion'
    or candidate->'source' is distinct from wanted->'source')) then return false; end if;
  elsif candidate->'systemId' is distinct from wanted->'systemId' or candidate->'systemVersion' is distinct from wanted->'systemVersion'
    or candidate->'source' is distinct from wanted->'source' or candidate->>'requirement'<>'range' then return false; end if;
 end if;
 if wanted->>'requirement'='range' and candidate->>'requirement'<>'any'
  and not(candidate->>'requirement'='unknown' and (filter->>'includeUnclassified')::boolean)
  and ((candidate->>'min') is null or (candidate->>'max') is null or (candidate->>'max')::numeric<(wanted->>'min')::numeric or (candidate->>'min')::numeric>(wanted->>'max')::numeric) then return false; end if;
 for item in select * from jsonb_each(wanted->'metrics') loop
  actual:=(candidate->'metrics'->>item.key)::numeric;
  if actual is null then return false; end if;
  if right(item.key,3)='Min' then
   if (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Max')) is null or (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Max'))::numeric<item.value::text::numeric then return false; end if;
  elsif right(item.key,3)='Max' then
   if (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Min')) is null or (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Min'))::numeric>item.value::text::numeric then return false; end if;
  elsif item.key in ('caromAverage','sampleGames') then
   if actual<item.value::text::numeric then return false; end if;
  elsif actual>item.value::text::numeric then return false; end if;
 end loop;
 if exists(select from jsonb_each(wanted->'context') c where candidate->'context'->c.key is distinct from c.value) then return false; end if;
 return not wanted ? 'purpose' or candidate->'purpose'=wanted->'purpose';
exception when others then return false;
end $$;

create or replace function sportmap.base_game_search_match_kind(sport text,candidate jsonb,criteria jsonb,legacy_level text default null,legacy_choices jsonb default '{}',legacy_brief jsonb default '{}') returns text
language plpgsql stable security definer set search_path='' as $$
declare catalog jsonb; format text:=coalesce(candidate->>'formatId',legacy_choices->>'format'); discipline text:=candidate->>'disciplineId'; item record; actual numeric; metric_key text; actual_metrics jsonb; kind text:='matched'; wanted jsonb:=criteria->'level';
begin
 if criteria is null then return 'matched';end if;
 if not sportmap.valid_game_search_criteria(criteria) or criteria->>'sportId' is distinct from sport then return null;end if;
 if candidate is not null and candidate->>'sportId' is distinct from sport then return null;end if;
 select definition into catalog from sportmap.sport_domain_catalog where sport_id=sport and version=1;
 if discipline is null then select d->>'id' into discipline from jsonb_array_elements(catalog->'disciplines') d where exists(select from jsonb_array_elements(d->'formats') f where f->>'id'=format);end if;
 if criteria ? 'disciplineId' and criteria->>'disciplineId' is distinct from discipline then return null;end if;
 if criteria ? 'formatIds' and not criteria->'formatIds' @> to_jsonb(array[format]) then return null;end if;
 if wanted is not null then
  if candidate is not null then
   if candidate->'version' is distinct from '1'::jsonb then return null;end if;
   -- The allowed-format OR is explicit and scoped to the declared discipline.
   if not exists(select from jsonb_array_elements(catalog->'disciplines') d cross join lateral jsonb_array_elements(d->'formats') f where (not criteria ? 'disciplineId' or d->'id'=criteria->'disciplineId') and f->>'id'=format) then return null;end if;
   if candidate->>'requirement'='any' then kind:='open';
   else
    if candidate ? 'systemId' and (candidate->'systemId' is distinct from wanted->'systemId' or candidate->'systemVersion' is distinct from wanted->'systemVersion' or candidate->'source' is distinct from wanted->'source') then return null;end if;
    if candidate->>'requirement'='unknown' then
     if not coalesce((criteria->>'includeUnclassified')::boolean,false) then return null;end if;kind:='unclassified';
    elsif candidate->>'requirement'<>'range' or candidate->'systemId' is distinct from wanted->'systemId' or candidate->>'min' is null or candidate->>'max' is null or (candidate->>'max')::numeric<(wanted->>'min')::numeric or (candidate->>'min')::numeric>(wanted->>'max')::numeric then return null;end if;
   end if;
  elsif legacy_level='all' then kind:='open';
  else if not coalesce((criteria->>'includeUnclassified')::boolean,false) then return null;end if;kind:='unclassified';end if;
 end if;
 actual_metrics:=coalesce(candidate->'metrics','{}');
 if sport in ('running','cycling') then
  for item in select * from (values('distanceKm','distance_km'),('paceMin','pace_min'),('paceMax','pace_max'),('speedMin','speed_min'),('speedMax','speed_max')) mapping(domain_key,brief_key) loop
   if not actual_metrics ? item.domain_key and legacy_brief ? item.brief_key then actual_metrics:=actual_metrics||jsonb_build_object(item.domain_key,legacy_brief->item.brief_key);end if;
  end loop;
 end if;
 for item in select * from jsonb_each(coalesce(criteria->'metrics','{}')) loop
  metric_key:=case when right(item.key,3)='Min' then left(item.key,length(item.key)-3)||'Max' when right(item.key,3)='Max' then left(item.key,length(item.key)-3)||'Min' else item.key end;
  actual:=(actual_metrics->>metric_key)::numeric;if actual is null then return null;end if;
  if right(item.key,3)='Min' or item.key in ('caromAverage','sampleGames') then
   if actual<item.value::text::numeric then return null;end if;
  elsif actual>item.value::text::numeric then return null;end if;
 end loop;
 for item in select * from jsonb_each(coalesce(criteria->'context','{}')) loop
  if coalesce(candidate->'context'->item.key,legacy_choices->item.key) is distinct from item.value then return null;end if;
 end loop;
 if criteria ? 'purpose' and candidate->'purpose' is distinct from criteria->'purpose' then return null;end if;
 return kind;
exception when others then return null;
end $$;

-- Invalidate cursors made with the previous ranking.
insert into sportmap.v6_catalog_revisions(city_id,revision)
select id,1 from sportmap.cities order by id
on conflict(city_id) do update set revision=sportmap.v6_catalog_revisions.revision+1;

notify pgrst, 'reload schema';

commit;
