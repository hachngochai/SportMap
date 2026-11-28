create table sportmap.v6_catalog_revisions (
  city_id text primary key references sportmap.cities on delete cascade,
  revision bigint not null default 0
);
alter table sportmap.v6_catalog_revisions enable row level security;
revoke all on sportmap.v6_catalog_revisions from public, anon, authenticated, sportmap_discovery_reader;

create function sportmap.v6_bump_catalog() returns trigger
language plpgsql security definer set search_path = '' as $$
declare before_city text; after_city text;
begin
  if not exists(select from sportmap.v6_capability where enabled) then return null; end if;
  if tg_op='UPDATE' and
    (old.status,old.starts_at,old.venue_id,old.host_user_id,old.sport_id,old.level,old.title_vi,
      old.accepts_requests,old.open_slots>0,old.sport_domain,old.game_choices,old.brief)
    is not distinct from
    (new.status,new.starts_at,new.venue_id,new.host_user_id,new.sport_id,new.level,new.title_vi,
      new.accepts_requests,new.open_slots>0,new.sport_domain,new.game_choices,new.brief)
    then return null; end if;
  if tg_op<>'INSERT' and old.status='open' then
    select city_id into before_city from sportmap.venues where id=old.venue_id;
  end if;
  if tg_op<>'DELETE' and new.status='open' then
    select city_id into after_city from sportmap.venues where id=new.venue_id;
  end if;
  insert into sportmap.v6_catalog_revisions(city_id,revision)
  select distinct city, 1 from unnest(array[before_city,after_city]) city where city is not null order by city
  on conflict(city_id) do update set revision=sportmap.v6_catalog_revisions.revision+1;
  return null;
end $$;
revoke all on function sportmap.v6_bump_catalog() from public, anon, authenticated, sportmap_discovery_reader;
create trigger v6_catalog_change after insert or update or delete on sportmap.games
for each row execute function sportmap.v6_bump_catalog();

create index v6_eligible_game_time_idx on sportmap.games(starts_at,id)
where status='open' and open_slots>0 and accepts_requests;
create index v6_blocked_sender_idx on sportmap.player_invites(sender_id,recipient_id) where status='blocked';
create index v6_blocked_recipient_idx on sportmap.player_invites(recipient_id,sender_id) where status='blocked';

create function public.sportmap_v6_set_recommendations(desired boolean, lower_sport text, clear_less boolean,
  goal_value text default null, replace_goal boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.sportmap_account_access() or not exists(select from sportmap.v6_capability where enabled) then return 'forbidden'; end if;
  if (lower_sport is not null and not exists(select from sportmap.sports where id=lower_sport)) or
    (goal_value is not null and goal_value not in ('social','practice','group','beginner-friendly')) then return 'invalid'; end if;
  insert into sportmap.v6_preferences(user_id) values (auth.uid()) on conflict do nothing;
  update sportmap.v6_preferences set
    personalize=coalesce(desired,personalize),
    goal=case when replace_goal then goal_value else goal end,
    less_sports=case when clear_less then '{}' when lower_sport is not null and not lower_sport=any(less_sports)
      then array_append(less_sports,lower_sport) else less_sports end,
    revision=revision+1
  where user_id=auth.uid() and (personalize is distinct from coalesce(desired,personalize) or
    (clear_less and cardinality(less_sports)>0) or (lower_sport is not null and not lower_sport=any(less_sports))
    or (replace_goal and goal is distinct from goal_value));
  return 'saved';
end $$;

create function sportmap.v6_recommendation_context(actor uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'revision',md5(jsonb_build_array(actor,p.city_id,p.weekly_availability,p.visible,p.play_cell,
      own.inputs,o.goal,o.revision,coalesce(r.revision,0),
      (select jsonb_agg(jsonb_build_array(rating_type,version) order by rating_type) from sportmap.pickleball_ratings where user_id=actor),
      (select string_agg(i.id::text,',' order by i.id) from sportmap.player_invites i
        where i.status='blocked' and actor in (i.sender_id,i.recipient_id)),
      (select string_agg(x.game_id||':'||x.status,',' order by x.game_id) from sportmap.participations x
        where x.player_id=actor and x.status not in ('withdrawn','rejected','expired')))::text),
    'city',c.name_vi,'sportIds',own.sports,'eligible',coalesce(o.personalize,true) and btrim(p.display_name)<>'' and own.sports is not null,
    'personalize',coalesce(o.personalize,true)
  )
  from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
  left join sportmap.v6_preferences o on o.user_id=p.user_id
  left join sportmap.v6_catalog_revisions r on r.city_id=p.city_id
  cross join lateral (
    select jsonb_agg(jsonb_build_array(s.sport_id,s.sport_domains,s.preference,s.skill_level) order by s.sport_id) inputs,
      array_agg(s.sport_id order by s.sport_id) sports
    from sportmap.player_sports s where s.user_id=actor
  ) own
  where p.user_id=actor
$$;

create function public.sportmap_v6_recommendation_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select sportmap.v6_recommendation_context(auth.uid())
  where public.sportmap_account_access() and exists(select from sportmap.v6_capability where enabled)
$$;

create function sportmap.v6_schedule_fit(schedule jsonb, starts timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select case when schedule is null or schedule->>'flexible'='true' then null else exists (
    select from jsonb_array_elements(schedule->'intervals') w
    cross join lateral (select extract(isodow from starts at time zone (schedule->>'timeZone'))::int as weekday,
      extract(hour from starts at time zone (schedule->>'timeZone'))::int*60 +
        extract(minute from starts at time zone (schedule->>'timeZone'))::int as minute) t
    where (t.weekday=(w->>'day')::int and t.minute>=(w->>'start')::int
      and (w->>'overnight'='true' or t.minute<(w->>'end')::int))
      or (w->>'overnight'='true' and t.weekday=(w->>'day')::int%7+1 and t.minute<(w->>'end')::int)
  ) end
$$;

-- NULL marks a missing or incomparable characteristic. All numeric comparisons
-- are relative to the exact format, discipline, scale, version and source.
create function sportmap.v6_assessment_signals(sport text, assessment jsonb, choices jsonb, plan jsonb, own jsonb)
returns table(level_match boolean,format_match boolean,pace_match boolean)
language sql stable set search_path = '' as $$
  with inputs as (
    select a, a->>'disciplineId'=assessment->>'disciplineId' and a->>'formatId'=assessment->>'formatId' as same_format,
      case sport when 'running' then 'pace' when 'cycling' then 'speed' when 'swimming' then 'swimPace' end as pace_key
    from jsonb_array_elements(coalesce(own,'[]')) a
  )
  select bool_or(case when same_format and a->>'requirement'='range' and assessment->>'requirement'='range'
    and (a->>'systemId',a->>'systemVersion',a->>'source')=(assessment->>'systemId',assessment->>'systemVersion',assessment->>'source')
    then (a->>'min')::numeric <= (assessment->>'max')::numeric and (a->>'max')::numeric >= (assessment->>'min')::numeric end),
    bool_or(same_format),
    bool_or(case when same_format and pace_key is not null and (a->'metrics' ? (pace_key||'Min')) and (a->'metrics' ? (pace_key||'Max')) then
      case when sportmap.game_search_match_kind(sport,assessment,jsonb_build_object('version',2,'sportId',sport,
        'disciplineId',a->>'disciplineId','formatIds',jsonb_build_array(a->>'formatId'),'metrics',
        jsonb_build_object(pace_key||'Min',a->'metrics'->(pace_key||'Min'),pace_key||'Max',a->'metrics'->(pace_key||'Max'))),
        null,choices,plan)='matched' then true
        when plan ? sport or assessment->'metrics' ? (pace_key||'Max') then false end end)
  from inputs
$$;

create function public.sportmap_v6_recommendations(country text, expected text, anchored_at timestamptz,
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
      case when prefs.goal in ('social','practice','beginner-friendly') then prefs.goal=g.sport_domain->>'purpose' end as goal,
      case when ps.preference is not null and s.profile_field is not null then ps.preference=g.game_choices->>s.profile_field end as style,
      case when rating.value_milli is not null and jsonb_typeof(g.brief#>'{pickleball,teamRule}')='object'
        then sportmap.game_search_match_kind('pickleball',g.sport_domain,
          jsonb_build_object('version',2,'sportId','pickleball','pickleball',jsonb_build_object(
            'ratingType',rating.rating_type,'playerRating',rating.value_milli)),g.level,g.game_choices,g.brief)='matched'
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
      case when e.sport_id='pickleball' and e.brief ? 'pickleball' and e.sport_domain->>'systemId'='dupr.entered'
        then e.scoped_rating else coalesce(e.scoped_rating,flags.level_match) end as level_match,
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

create function public.sportmap_v6_player_suggestions() returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (
    select p.user_id,p.city_id from sportmap.player_profiles p
    where p.user_id=auth.uid() and public.sportmap_v6_recommendation_context()->>'eligible'='true'
  ), matching_sports as (
    select p.id,p.display_name,ps.sport_id,s.sort_order,
      exists(
        select from jsonb_array_elements(selection.sport_domains) a
        cross join jsonb_array_elements(ps.sport_domains) b
        where a->>'requirement'='range' and b->>'requirement'='range'
          and (a->>'disciplineId',a->>'formatId',a->>'systemId',a->>'systemVersion',a->>'source')
            =(b->>'disciplineId',b->>'formatId',b->>'systemId',b->>'systemVersion',b->>'source')
          and (a->>'min')::numeric<=(b->>'max')::numeric and (a->>'max')::numeric>=(b->>'min')::numeric
      ) as matches_level
    from viewer mine join sportmap.player_sports selection on selection.user_id=mine.user_id
    join sportmap.player_sports ps on ps.sport_id=selection.sport_id
    join sportmap.player_profiles p on p.user_id=ps.user_id and p.city_id=mine.city_id
    join sportmap.sports s on s.id=ps.sport_id
    where p.visible and p.disclose_profile and p.play_cell is not null and btrim(p.display_name)<>'' and not p.is_demo
      and sportmap.aa_public_recipient(mine.user_id,p.id,ps.sport_id) is not null
      and not exists(select from sportmap.account_restrictions r where r.user_id=p.user_id)
  ), one_sport as (
    select distinct on (id) id,display_name,sport_id,matches_level from matching_sports
    order by id,matches_level desc,sort_order,sport_id
  ), picked as (
    select * from one_sport order by matches_level desc,id limit 3
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',display_name,'sportId',sport_id,
    'reason',case when matches_level then 'level' else 'sport' end) order by matches_level desc,id),'[]')
  from picked
$$;

revoke all on function sportmap.v6_recommendation_context(uuid), sportmap.v6_schedule_fit(jsonb,timestamptz),
  sportmap.v6_assessment_signals(text,jsonb,jsonb,jsonb,jsonb), public.sportmap_v6_recommendation_context(),
  public.sportmap_v6_recommendations(text,text,timestamptz,integer,timestamptz,text), public.sportmap_v6_set_recommendations(boolean,text,boolean,text,boolean),
  public.sportmap_v6_player_suggestions()
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_v6_recommendation_context(),
  public.sportmap_v6_recommendations(text,text,timestamptz,integer,timestamptz,text),
  public.sportmap_v6_set_recommendations(boolean,text,boolean,text,boolean), public.sportmap_v6_player_suggestions() to authenticated;
notify pgrst, 'reload schema';
