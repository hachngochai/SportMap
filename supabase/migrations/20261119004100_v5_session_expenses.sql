create table sportmap.session_expenses (
  id uuid primary key,
  game_id text not null references sportmap.games on delete cascade,
  version integer not null default 0 check(version>=0),
  terms_version integer not null default 0 check(terms_version between 0 and version)
);
create index session_expenses_game_idx on sportmap.session_expenses(game_id,id);

create table sportmap.session_expense_terms (
  expense_id uuid not null references sportmap.session_expenses on delete cascade,
  version integer not null check(version>=0),
  label text not null check(char_length(label) between 2 and 100),
  total_minor integer not null check(total_minor>0),
  void_reason text check(void_reason is null or char_length(void_reason) between 3 and 160),
  changed_at timestamptz not null default clock_timestamp(),
  primary key(expense_id,version)
);

create table sportmap.session_expense_shares (
  expense_id uuid not null,
  terms_version integer not null,
  subject_key text not null check(subject_key~'^(player|guest):[a-f0-9-]{36}$'),
  amount_minor integer not null check(amount_minor>0),
  primary key(expense_id,terms_version,subject_key),
  foreign key(expense_id,terms_version) references sportmap.session_expense_terms on delete cascade
);

create table sportmap.session_expense_external (
  expense_id uuid not null references sportmap.session_expenses on delete cascade,
  subject_key text not null,
  recorded_minor integer not null check(recorded_minor>=0),
  primary key(expense_id,subject_key)
);

create table sportmap.session_expense_responses (
  expense_id uuid not null,
  terms_version integer not null,
  subject_key text not null,
  reaction text not null check(reaction in ('accepted','disputed')),
  note text not null check(char_length(note)<=240),
  primary key(expense_id,terms_version,subject_key),
  foreign key(expense_id,terms_version,subject_key) references sportmap.session_expense_shares on delete cascade
);

create table sportmap.session_expense_actions (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users on delete set null,
  request_id uuid not null,
  expense_id uuid not null references sportmap.session_expenses on delete cascade,
  operation text not null check(operation in ('save','void','external','respond')),
  version integer not null check(version>=0),
  changes jsonb not null,
  fingerprint bytea not null,
  created_at timestamptz not null default clock_timestamp(),
  unique(actor_id,request_id),
  unique(expense_id,version)
);

alter table sportmap.session_expenses enable row level security;
alter table sportmap.session_expense_terms enable row level security;
alter table sportmap.session_expense_shares enable row level security;
alter table sportmap.session_expense_external enable row level security;
alter table sportmap.session_expense_responses enable row level security;
alter table sportmap.session_expense_actions enable row level security;
revoke all on sportmap.session_expenses,sportmap.session_expense_terms,sportmap.session_expense_shares,
  sportmap.session_expense_external,sportmap.session_expense_responses,sportmap.session_expense_actions
  from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided',
    'session_expense_changed','session_expense_disputed'));

create function sportmap.session_expense_visible(g sportmap.games,actor uuid)
returns boolean language sql stable set search_path='' as $$
  select actor is not null and sportmap.guest_seats_enabled(g) and g.host_user_id is not null and g.starts_at<=now() and
    (g.host_user_id=actor or (not sportmap.group_blocked(actor,g.host_user_id)
      and exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=actor and p.status='confirmed')))
$$;

create function sportmap.session_expense_people(g sportmap.games)
returns table(subject_key text, label text, recipient uuid) language sql stable set search_path='' as $$
  select 'player:'||g.host_user_id::text,'Chủ buổi',g.host_user_id
  where g.host_user_id is not null
  union all
  select 'player:'||p.player_id::text,coalesce(nullif(profile.display_name,''),'Người chơi '||upper(left(md5(p.player_id::text||g.id),6))),p.player_id
  from sportmap.participations p left join sportmap.player_profiles profile on profile.user_id=p.player_id
    and sportmap.aa_public_recipient(g.host_user_id,profile.id)=p.player_id
  where p.game_id=g.id and p.status='confirmed' and p.player_id<>g.host_user_id
    and not sportmap.group_blocked(p.player_id,g.host_user_id)
    and not exists(select from sportmap.account_restrictions r where r.user_id=p.player_id)
  union all
  select 'guest:'||s.id::text,s.alias||' · khách',null::uuid
  from sportmap.game_guest_seats s where s.game_id=g.id and s.state='held'
$$;

create function sportmap.notify_session_expense(e sportmap.session_expenses,g sportmap.games)
returns void language sql set search_path='' as $$
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
  select distinct p.recipient,'session_expense_changed','/games/'||g.id||'/expenses',
    'expense:'||e.id||':'||e.version||':'||p.recipient
  from sportmap.session_expense_people(g) p
  where p.recipient is not null and p.recipient<>g.host_user_id and exists(
    select from sportmap.session_expense_shares s where s.expense_id=e.id
      and s.terms_version in (e.terms_version,e.terms_version-1) and s.subject_key=p.subject_key)
  on conflict do nothing
$$;

create function public.sportmap_session_expenses(target_game text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  host boolean;
  money text;
  zone text;
begin
  if not public.sportmap_account_access() then return null; end if;
  select * into g from sportmap.games x where x.id=target_game;
  if not found or not sportmap.session_expense_visible(g,actor) then return null; end if;
  host:=g.host_user_id=actor;
  select co.currency,c.time_zone into money,zone from sportmap.venues v join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code where v.id=g.venue_id;
  return jsonb_build_object('title',g.title_vi,'host',host,'canAdd',host and g.status in ('open','closed'),'currency',money,'timeZone',zone,
    'people',case when host then
      (select coalesce(jsonb_agg(jsonb_build_object('key',p.subject_key,'label',p.label)
        order by p.recipient is distinct from actor,p.label,p.subject_key),'[]'::jsonb) from sportmap.session_expense_people(g) p)
      else '[]'::jsonb end,
    'items',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'version',e.version,'termsVersion',e.terms_version,
      'label',t.label,'total',case when host then t.total_minor end,'voidReason',t.void_reason,'changedAt',t.changed_at,
      'shares',(select coalesce(jsonb_agg(jsonb_build_object('key',case when host then s.subject_key end,
        'label',case when host then coalesce(p.label,'Người đã tham dự') end,'amount',s.amount_minor,'recorded',coalesce(x.recorded_minor,0),
        'reaction',r.reaction,'note',r.note) order by s.subject_key),'[]'::jsonb)
        from sportmap.session_expense_shares s
        left join sportmap.session_expense_people(g) p on p.subject_key=s.subject_key and host
        left join sportmap.session_expense_external x on x.expense_id=e.id and x.subject_key=s.subject_key
        left join sportmap.session_expense_responses r on r.expense_id=s.expense_id and r.terms_version=s.terms_version and r.subject_key=s.subject_key
        where s.expense_id=e.id and s.terms_version=e.terms_version and (host or s.subject_key='player:'||actor::text)),
      'history',(select coalesce(jsonb_agg(jsonb_build_object('version',prior.version,'label',prior.label,
        'total',case when host then prior.total_minor end,'amount',(select s.amount_minor from sportmap.session_expense_shares s
          where s.expense_id=e.id and s.terms_version=prior.version and s.subject_key='player:'||actor::text),
        'changedAt',prior.changed_at) order by prior.version desc),'[]'::jsonb)
        from (select old.* from sportmap.session_expense_terms old where old.expense_id=e.id and old.version<e.terms_version
          and (host or exists(select from sportmap.session_expense_shares s where s.expense_id=old.expense_id
            and s.terms_version=old.version and s.subject_key='player:'||actor::text)) order by old.version desc limit 20) prior)
      ) order by t.changed_at desc,e.id),'[]'::jsonb)
      from sportmap.session_expenses e join sportmap.session_expense_terms t on t.expense_id=e.id and t.version=e.terms_version
      where e.game_id=g.id and (host or exists(select from sportmap.session_expense_shares s
        where s.expense_id=e.id and s.subject_key='player:'||actor::text))));
end
$$;

create function public.sportmap_write_session_expense(target_game text,item_id uuid,request_id uuid,expected_version integer,
  operation text,payload jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  e sportmap.session_expenses%rowtype;
  previous sportmap.session_expense_actions%rowtype;
  terms sportmap.session_expense_terms%rowtype;
  digest bytea;
  member_key text;
  total int;
  part_count int;
  amount int;
  memo text;
  paid int;
  chosen jsonb;
  host boolean;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if request_id is null or item_id is null or expected_version is null or expected_version<0 or not coalesce(
    operation in ('save','void','external','respond'),false) or jsonb_typeof(payload) is distinct from 'object'
    or octet_length(payload::text)>9000 then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:expense:'||actor||':'||request_id,0));
  select * into g from sportmap.games x where x.id=target_game for update;
  if not found or not sportmap.session_expense_visible(g,actor) then return 'unavailable'; end if;
  host:=g.host_user_id=actor;
  if not host and operation<>'respond' then return 'unavailable'; end if;
  digest:=sha256(convert_to(jsonb_build_array(target_game,item_id,expected_version,operation,payload)::text,'UTF8'));
  select * into previous from sportmap.session_expense_actions a where a.actor_id=actor and a.request_id=sportmap_write_session_expense.request_id;
  if found then return case when previous.fingerprint=digest then 'saved' else 'invalid' end; end if;

  select * into e from sportmap.session_expenses x where x.id=item_id and x.game_id=g.id for update;
  if not found then
    if not host or g.status not in ('open','closed') or operation<>'save' or expected_version<>0 then return 'unavailable'; end if;
    if exists(select from sportmap.session_expenses x where x.id=item_id) then return 'unavailable'; end if;
  elsif e.version is distinct from expected_version then return 'stale';
  end if;
  if e.id is not null then
    select * into terms from sportmap.session_expense_terms t where t.expense_id=e.id and t.version=e.terms_version;
    if terms.void_reason is not null then return 'unavailable'; end if;
  end if;

  if operation='save' then
    if payload-array['label','total','people']<>'{}'::jsonb or not sportmap.valid_outdoor_text(payload->'label',100,2)
      or not sportmap.valid_integer_between(payload->'total',1,2147483647) or jsonb_typeof(payload->'people') is distinct from 'array'
      then return 'invalid'; end if;
    chosen:=payload->'people';
    total:=(payload->>'total')::int;
    part_count:=jsonb_array_length(chosen);
    if part_count not between 1 and 101 or total<part_count or (select count(distinct k) from jsonb_array_elements_text(chosen) k)<>part_count
      or exists(select from jsonb_array_elements_text(chosen) k where not exists(
        select from sportmap.session_expense_people(g) p where p.subject_key=k)) then return 'invalid'; end if;
    if e.id is null then
      insert into sportmap.session_expenses(id,game_id,version,terms_version) values(item_id,g.id,1,1) on conflict do nothing returning * into e;
      if not found then return 'unavailable'; end if;
    else
      if exists(select from sportmap.session_expense_external x where x.expense_id=e.id and x.recorded_minor>0
        and not(chosen?x.subject_key)) then return 'has_recording'; end if;
      update sportmap.session_expenses x set version=x.version+1,terms_version=x.terms_version+1 where x.id=e.id returning * into e;
    end if;
    insert into sportmap.session_expense_terms(expense_id,version,label,total_minor) values(e.id,e.terms_version,payload->>'label',total);
    insert into sportmap.session_expense_shares(expense_id,terms_version,subject_key,amount_minor)
      select e.id,e.terms_version,k,total/part_count+(row_number() over(order by k)<=total%part_count)::int
      from jsonb_array_elements_text(chosen) k;
    perform sportmap.notify_session_expense(e,g);
  elsif operation='void' then
    if payload-'reason'<>'{}'::jsonb or not sportmap.valid_outdoor_text(payload->'reason',160,3) then return 'invalid'; end if;
    update sportmap.session_expenses x set version=x.version+1,terms_version=x.terms_version+1 where x.id=e.id returning * into e;
    insert into sportmap.session_expense_terms(expense_id,version,label,total_minor,void_reason)
      values(e.id,e.terms_version,terms.label,terms.total_minor,payload->>'reason');
    insert into sportmap.session_expense_shares(expense_id,terms_version,subject_key,amount_minor)
      select e.id,e.terms_version,s.subject_key,s.amount_minor
      from sportmap.session_expense_shares s where s.expense_id=e.id and s.terms_version=terms.version;
    perform sportmap.notify_session_expense(e,g);
  elsif operation='external' then
    member_key:=payload->>'person';
    if payload-array['person','amount']<>'{}'::jsonb or not sportmap.valid_integer_between(payload->'amount',0,2147483647)
      then return 'invalid'; end if;
    select s.amount_minor into amount from sportmap.session_expense_shares s
      where s.expense_id=e.id and s.terms_version=e.terms_version and s.subject_key=member_key;
    if not found then return 'unavailable'; end if;
    paid:=(payload->>'amount')::int;
    if paid>amount then return 'invalid'; end if;
    insert into sportmap.session_expense_external(expense_id,subject_key,recorded_minor) values(e.id,member_key,paid)
      on conflict(expense_id,subject_key) do update set recorded_minor=excluded.recorded_minor;
    update sportmap.session_expenses x set version=x.version+1 where x.id=e.id returning * into e;
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    select p.recipient,'session_expense_changed','/games/'||g.id||'/expenses',
      'expense-external:'||e.id||':'||e.version||':'||p.recipient
    from sportmap.session_expense_people(g) p where p.subject_key=member_key and p.recipient is not null and p.recipient<>actor
    on conflict do nothing;
  else
    member_key:='player:'||actor::text;
    memo:=payload->>'note';
    if host or payload-array['reaction','note']<>'{}'::jsonb or not coalesce(payload->>'reaction' in ('accepted','disputed'),false)
      or not sportmap.valid_outdoor_text(payload->'note',240,case when payload->>'reaction'='disputed' then 3 else 0 end)
      then return 'invalid'; end if;
    if not exists(select from sportmap.session_expense_shares s where s.expense_id=e.id
      and s.terms_version=e.terms_version and s.subject_key=member_key) then return 'unavailable'; end if;
    insert into sportmap.session_expense_responses(expense_id,terms_version,subject_key,reaction,note)
      values(e.id,e.terms_version,member_key,payload->>'reaction',memo)
      on conflict(expense_id,terms_version,subject_key) do update set reaction=excluded.reaction,note=excluded.note;
    update sportmap.session_expenses x set version=x.version+1 where x.id=e.id returning * into e;
    if payload->>'reaction'='disputed' then
      insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
        values(g.host_user_id,'session_expense_disputed','/games/'||g.id||'/expenses','expense-dispute:'||e.id||':'||e.version);
    end if;
  end if;
  insert into sportmap.session_expense_actions(actor_id,request_id,expense_id,operation,version,changes,fingerprint)
    values(actor,request_id,e.id,operation,e.version,payload,digest);
  return 'saved';
end
$$;

revoke all on function sportmap.session_expense_visible(sportmap.games,uuid),sportmap.session_expense_people(sportmap.games),
  sportmap.notify_session_expense(sportmap.session_expenses,sportmap.games),
  public.sportmap_session_expenses(text),public.sportmap_write_session_expense(text,uuid,uuid,integer,text,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_session_expenses(text),public.sportmap_write_session_expense(text,uuid,uuid,integer,text,jsonb)
  to authenticated;
notify pgrst,'reload schema';
