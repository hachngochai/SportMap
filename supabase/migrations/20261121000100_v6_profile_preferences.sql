create table sportmap.v6_capability (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  live_enabled boolean not null default false,
  feedback_enabled boolean not null default false
);
insert into sportmap.v6_capability default values;

create table sportmap.v6_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  palette text check (palette in ('emerald','forest','ocean','ivory','mint')),
  scheme text check (scheme in ('light','dark','system')),
  motion text not null default 'system' check (motion in ('system','reduced','off')),
  mascot_hidden boolean not null default false,
  personalize boolean not null default true,
  less_sports text[] not null default '{}' check (cardinality(less_sports) <= 9),
  goal text check (goal in ('social','practice','group','beginner-friendly')),
  revision integer not null default 0,
  appearance_revision integer not null default 0
);

create table sportmap.v6_onboarding (
  user_id uuid primary key references auth.users on delete cascade,
  version smallint not null default 1 check (version = 1),
  status text not null default 'not_started' check (status in ('not_started','in_progress','ready','deferred')),
  step smallint not null default 1 check (step between 1 and 3),
  revision integer not null default 0,
  request_id uuid,
  draft jsonb not null default '{}' check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 2048)
);
alter table sportmap.v6_capability enable row level security;
alter table sportmap.v6_preferences enable row level security;
alter table sportmap.v6_onboarding enable row level security;
revoke all on sportmap.v6_capability, sportmap.v6_preferences, sportmap.v6_onboarding from public, anon, authenticated, sportmap_discovery_reader;

create function public.sportmap_v6_capability() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('version',1,'enabled',enabled,'live',enabled and live_enabled,'feedback',enabled and feedback_enabled)
  from sportmap.v6_capability where singleton
$$;

create function public.sportmap_v6_my_preferences() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('palette',p.palette,'theme',p.scheme,'motion',coalesce(p.motion,'system'),
    'mascotHidden',coalesce(p.mascot_hidden,false),'appearanceRevision',coalesce(p.appearance_revision,0),
    'personalize',coalesce(p.personalize,true),'lessSports',coalesce(p.less_sports,'{}'::text[]),
    'goal',p.goal,'revision',coalesce(p.revision,0))
  from sportmap.v6_capability c left join sportmap.v6_preferences p on p.user_id=auth.uid()
  where c.enabled and public.sportmap_account_access()
$$;

create function public.sportmap_v6_save_appearance(palette_value text, scheme_value text, motion_value text, hidden_value boolean, expected integer)
returns text language plpgsql security definer set search_path = '' as $$
declare current_value sportmap.v6_preferences;
begin
  if not public.sportmap_account_access() or not exists(select from sportmap.v6_capability where enabled) then return 'forbidden'; end if;
  if coalesce(palette_value,'') not in ('emerald','forest','ocean','ivory','mint')
    or coalesce(scheme_value,'') not in ('light','dark','system')
    or coalesce(motion_value,'') not in ('system','reduced','off')
    or hidden_value is null or expected is null then return 'invalid'; end if;
  insert into sportmap.v6_preferences(user_id) values (auth.uid()) on conflict do nothing;
  select * into current_value from sportmap.v6_preferences where user_id=auth.uid() for update;
  if (current_value.palette,current_value.scheme,current_value.motion,current_value.mascot_hidden)
    is not distinct from (palette_value,scheme_value,motion_value,hidden_value) then return 'saved'; end if;
  if current_value.appearance_revision <> expected then return 'conflict'; end if;
  update sportmap.v6_preferences set palette=palette_value, scheme=scheme_value, motion=motion_value,
    mascot_hidden=hidden_value, appearance_revision=appearance_revision+1 where user_id=auth.uid();
  return 'saved';
end $$;

create function public.sportmap_v6_my_onboarding() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('version',1,
    'status',case when p.user_id is not null and btrim(p.display_name)<>'' and exists(
      select from sportmap.player_sports ps where ps.user_id=p.user_id
    ) then 'ready' when p.user_id is not null then 'deferred' else coalesce(o.status,'not_started') end,
    'hasProfile',p.user_id is not null,'step',coalesce(o.step,1),'revision',coalesce(o.revision,0),
    'draft',case when p.user_id is null then coalesce(o.draft,'{}'::jsonb) else '{}'::jsonb end)
  from sportmap.v6_capability c
  left join sportmap.player_profiles p on p.user_id=auth.uid()
  left join sportmap.v6_onboarding o on o.user_id=auth.uid()
  where c.enabled and public.sportmap_account_access()
$$;

create function public.sportmap_v6_save_onboarding(
  expected integer, request_key uuid, command text, input jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
  state sportmap.v6_onboarding;
  sports text[];
  city text;
  area text;
  mode text;
  name text;
  goal_value text;
  schedule jsonb;
  domains jsonb;
  result text;
begin
  if not public.sportmap_account_access() or not sportmap.aa_profile_policy()
    or not exists(select from sportmap.v6_capability where enabled) then return '{"error":"forbidden"}'; end if;
  if request_key is null or expected is null or coalesce(command,'') not in ('sports','area','finish','defer')
    or jsonb_typeof(input) is distinct from 'object' or octet_length(input::text)>36000 then return '{"error":"invalid"}'; end if;

  -- The V5 profile writer uses the same account lock. A completed profile created
  -- in another tab or on an old client always wins over an onboarding draft.
  perform pg_advisory_xact_lock(hashtextextended('sportmap:profile:' || actor::text,0));
  if exists(select from sportmap.player_profiles p where p.user_id=actor) then
    return public.sportmap_v6_my_onboarding();
  end if;
  insert into sportmap.v6_onboarding(user_id) values (actor) on conflict do nothing;
  select * into state from sportmap.v6_onboarding where user_id=actor for update;
  if state.request_id=request_key then return public.sportmap_v6_my_onboarding(); end if;
  if state.revision<>expected then return '{"error":"conflict"}'; end if;

  if command='defer' then
    state.status:='deferred';
  elsif command='sports' then
    if jsonb_typeof(input->'sports') is distinct from 'array' then return '{"error":"sport_ids"}'; end if;
    select array_agg(value) into sports from jsonb_array_elements_text(input->'sports');
    name:=btrim(input->>'name');
    goal_value:=input->>'goal';
    if coalesce(char_length(name),0) not between 1 and 32 or not sportmap.valid_game_description(name)
      or name ~ '[[:cntrl:]]' then return '{"error":"nickname"}'; end if;
    if coalesce(cardinality(sports),0) not between 1 and 5 or
      (select count(distinct item) from unnest(sports) item)<>cardinality(sports) or
      exists(select from unnest(sports) item where not exists(select from sportmap.sports s where s.id=item))
      then return '{"error":"sport_ids"}'; end if;
    if goal_value is not null and goal_value not in ('social','practice','group','beginner-friendly') then return '{"error":"invalid"}'; end if;
    state.draft:=state.draft||jsonb_build_object('name',name,'sports',sports,'goal',goal_value);
    state.step:=2;
    state.status:='in_progress';
  elsif command='area' then
    if not (state.draft ? 'sports') then return '{"error":"sport_ids"}'; end if;
    city:=input->>'city';
    area:=input->>'cell';
    mode:=input->>'mode';
    if coalesce(mode,'') not in ('hidden','area','profile') then return '{"error":"invalid"}'; end if;
    if not exists(select from sportmap.cities c join sportmap.countries n on n.code=c.country_code
      where c.id=city and n.player_discovery_enabled) then return '{"error":"target_city"}'; end if;
    if (area is null and mode<>'hidden') or (area is not null and not exists(
      select from sportmap.cities c left join sportmap.search_regions r on r.id=c.search_region_id
      where c.id=city and extensions.st_intersects(c.bounds,sportmap.play_cell_bounds(area))
        and (r.id is null or extensions.st_covers(r.geometry,extensions.st_centroid(sportmap.play_cell_bounds(area))))
    )) then return '{"error":"target_cell"}'; end if;
    state.draft:=state.draft||jsonb_build_object('city',city,'cell',area,'mode',mode);
    state.step:=3;
    state.status:='in_progress';
  else
    if not (state.draft ?& array['sports','name','city','mode']) then return '{"error":"invalid"}'; end if;
    select array_agg(value) into sports from jsonb_array_elements_text(state.draft->'sports');
    schedule:=nullif(input->'availability','null'::jsonb);
    domains:=coalesce(input->'domains','{}');
    goal_value:=state.draft->>'goal';
    result:=public.sportmap_save_discovery_profile_v5(
      state.draft->>'city',state.draft->>'mode','flexible',
      case when goal_value in ('practice','beginner-friendly') then goal_value else 'social' end,
      sports,'',state.draft->>'name','','{}',state.draft->>'cell','{}',domains,schedule
    );
    if result<>'saved' then
      return jsonb_build_object('error',case when result='invalid_area' then 'target_cell' else result end);
    end if;
    insert into sportmap.v6_preferences(user_id,goal,revision) values (actor,goal_value,1)
    on conflict(user_id) do update set goal=excluded.goal,revision=sportmap.v6_preferences.revision+1;
    state.status:='ready';
    state.draft:='{}';
  end if;

  update sportmap.v6_onboarding set status=state.status, step=state.step, draft=state.draft,
    revision=state.revision+1, request_id=request_key where user_id=actor;
  return public.sportmap_v6_my_onboarding();
end $$;

revoke all on function public.sportmap_v6_capability(), public.sportmap_v6_my_preferences(),
  public.sportmap_v6_save_appearance(text,text,text,boolean,integer),
  public.sportmap_v6_my_onboarding(), public.sportmap_v6_save_onboarding(integer,uuid,text,jsonb)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_v6_capability() to anon, authenticated;
grant execute on function public.sportmap_v6_my_preferences(), public.sportmap_v6_save_appearance(text,text,text,boolean,integer),
  public.sportmap_v6_my_onboarding(), public.sportmap_v6_save_onboarding(integer,uuid,text,jsonb) to authenticated;
notify pgrst, 'reload schema';
