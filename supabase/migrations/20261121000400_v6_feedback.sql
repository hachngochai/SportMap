alter table sportmap.v6_capability add column feedback_ingest_hash bytea;
create or replace function public.sportmap_v6_capability() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('version',1,'enabled',enabled,'live',enabled and live_enabled,
    'feedback',enabled and feedback_enabled and feedback_ingest_hash is not null)
  from sportmap.v6_capability where singleton
$$;
create table sportmap.v6_feedback (
  id uuid primary key,
  author uuid references auth.users on delete cascade,
  message text not null check (char_length(message) between 3 and 1500),
  kind text check (kind in ('idea','bug')),
  contact boolean not null default false,
  guest_email text,
  context jsonb not null,
  submitted_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  published_at timestamptz,
  revision integer not null default 0,
  status text not null default 'new' check (status in ('new','triaged','in_progress','resolved','declined')),
  assigned_to uuid references auth.users on delete set null,
  tags text[] not null default '{}' check (cardinality(tags)<=6),
  merged_into uuid references sportmap.v6_feedback on delete set null check (merged_into<>id),
  reply text check (char_length(reply)<=1500),
  fingerprint bytea not null
);
create index v6_feedback_author_idx on sportmap.v6_feedback(author,submitted_at desc,id);
create index v6_feedback_queue_idx on sportmap.v6_feedback(submitted_at desc,id);
create index v6_feedback_merge_idx on sportmap.v6_feedback(merged_into) where merged_into is not null;

create table sportmap.v6_feedback_images (
  id uuid primary key references sportmap.v6_feedback on delete cascade,
  png bytea not null check (octet_length(png) between 57 and 524288 and
    substring(png from 1 for 8)=decode('89504e470d0a1a0a','hex'))
);
create table sportmap.v6_feedback_audit (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references sportmap.v6_feedback on delete cascade,
  actor uuid references auth.users on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  change jsonb not null,
  note text check (char_length(note)<=1500)
);

create table sportmap.v6_feedback_limits (
  actor_key text not null,
  hour_start timestamptz not null,
  submissions integer not null check (submissions > 0),
  primary key(actor_key,hour_start)
);
alter table sportmap.v6_feedback enable row level security;
alter table sportmap.v6_feedback_images enable row level security;
alter table sportmap.v6_feedback_audit enable row level security;
alter table sportmap.v6_feedback_limits enable row level security;
revoke all on sportmap.v6_feedback,sportmap.v6_feedback_images,sportmap.v6_feedback_audit,
  sportmap.v6_feedback_limits from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.v6_feedback_open() returns boolean language sql stable set search_path=''
as $$ select exists(select from sportmap.v6_capability where enabled and feedback_enabled and feedback_ingest_hash is not null) $$;

create function public.sportmap_v6_submit_feedback(ingest text, ticket_id uuid, network_key text,
  message_value text, kind_value text, contact_value boolean, guest_contact text, details jsonb, image_base64 text)
returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); normalized text:=btrim(message_value); prior sportmap.v6_feedback;
  fingerprint_value bytea; image_value bytea; key_value text; limit_value integer;
  bucket timestamptz:=date_trunc('hour',statement_timestamp());
begin
  if not sportmap.v6_feedback_open() or ingest is null or char_length(ingest)>160 or not exists(
    select from sportmap.v6_capability where feedback_ingest_hash=sha256(convert_to(ingest,'UTF8'))
  ) or (actor is not null and not public.sportmap_account_access()) then return 'forbidden'; end if;
  if ticket_id is null or contact_value is null or coalesce(char_length(normalized),0) not between 3 and 1500
    or (kind_value is not null and kind_value not in ('idea','bug'))
    or (guest_contact is not null and (actor is not null or not contact_value or char_length(guest_contact)>254
      or guest_contact !~* '^[^[:space:]@]+@[^[:space:]@.]+\.[^[:space:]@]+$'))
    or (actor is null and contact_value and guest_contact is null)
    or jsonb_typeof(details) is distinct from 'object' or octet_length(details::text)>400
    or not details ?& array['route','version','palette','device']
    or details-array['route','version','palette','device'] <> '{}'::jsonb
    or coalesce(details->>'route','') !~ '^/(games/(new|detail|chat|join)|players(/profile|/chat)?|my-games|groups|intents|notifications|account|settings|onboarding|feedback|other)?$'
    or coalesce(details->>'version','') !~ '^[a-zA-Z0-9._-]{1,64}$'
    or coalesce(details->>'palette','') not in ('emerald','forest','ocean','ivory','mint')
    or coalesce(details->>'device','') not in ('mobile','desktop')
    or (actor is null and coalesce(network_key,'') !~ '^[a-f0-9]{64}$') then return 'invalid'; end if;

  if image_base64 is not null then
    if octet_length(image_base64)>699052 or image_base64 !~ '^[A-Za-z0-9+/]+={0,2}$' then return 'invalid_image'; end if;
    begin image_value:=decode(image_base64,'base64');
    exception when data_exception then return 'invalid_image'; end;
    if octet_length(image_value) not between 57 and 524288 or substring(image_value from 1 for 8)<>decode('89504e470d0a1a0a','hex')
      then return 'invalid_image'; end if;
  end if;
  fingerprint_value:=sha256(convert_to(jsonb_build_array(normalized,kind_value,contact_value,guest_contact,details->>'route',
    encode(sha256(image_value),'hex'))::text,'UTF8'));

  perform pg_advisory_xact_lock(hashtextextended('sportmap:v6-feedback:'||ticket_id::text,0));
  select * into prior from sportmap.v6_feedback f where f.id=ticket_id;
  if found then
    if prior.author is not distinct from actor and prior.fingerprint=fingerprint_value then return 'saved'; end if;
    return 'conflict';
  end if;

  -- Same lock order for every request. Guest addresses are hashed in the Worker
  -- with an hourly salt; plain IPs never enter Postgres.
  key_value:=case when actor is null then 'guest:'||network_key else 'member:'||encode(sha256(convert_to(actor::text,'UTF8')),'hex') end;
  limit_value:=case when actor is null then 3 else 8 end;
  if actor is null then
    perform pg_advisory_xact_lock(hashtextextended('sportmap:v6-feedback:guest-global:'||bucket::text,0));
    if coalesce((select submissions from sportmap.v6_feedback_limits where actor_key='guest-total' and hour_start=bucket),0)>=120 then return 'limited'; end if;
  end if;
  insert into sportmap.v6_feedback_limits(actor_key,hour_start,submissions) values(key_value,bucket,1)
  on conflict(actor_key,hour_start) do update set submissions=sportmap.v6_feedback_limits.submissions+1
  where sportmap.v6_feedback_limits.submissions<limit_value;
  if not found then return 'limited'; end if;
  if actor is null then
    insert into sportmap.v6_feedback_limits(actor_key,hour_start,submissions) values('guest-total',bucket,1)
    on conflict(actor_key,hour_start) do update set submissions=sportmap.v6_feedback_limits.submissions+1;
  end if;
  insert into sportmap.v6_feedback(id,author,message,kind,contact,guest_email,context,fingerprint)
  values(ticket_id,actor,normalized,kind_value,contact_value,guest_contact,details,fingerprint_value);
  if image_value is not null then insert into sportmap.v6_feedback_images(id,png) values(ticket_id,image_value); end if;
  return 'saved';
end $$;

create function public.sportmap_v6_feedback_list(operator_view boolean, before_id uuid default null, focus_id uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
  with allowed as (
    select operator_view as admin from (select 1) guard
    where sportmap.v6_feedback_open() and public.sportmap_account_access()
      and (not operator_view or public.sportmap_is_admin())
  ), page as (
    select f.*, a.admin from allowed a join sportmap.v6_feedback f on a.admin or f.author=auth.uid()
    where (focus_id is null or f.id=focus_id) and (before_id is null or (f.submitted_at,f.id) < (
      select x.submitted_at,x.id from sportmap.v6_feedback x where x.id=before_id and (a.admin or x.author=auth.uid())
    ))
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
    'assignees',case when operator_view then (select coalesce(jsonb_agg(jsonb_build_object('id',a.user_id,'label',coalesce(u.email,a.user_id::text)) order by u.email,a.user_id),'[]')
      from sportmap.administrators a join auth.users u on u.id=a.user_id where not exists(
        select from sportmap.account_restrictions r where r.user_id=a.user_id)) else '[]'::jsonb end)
  where exists(select from allowed)
$$;
create index v6_feedback_audit_ticket_idx on sportmap.v6_feedback_audit(ticket_id,id desc);

create function public.sportmap_v6_feedback_image(ticket_id uuid)
returns text language sql stable security definer set search_path='' as $$
  select encode(i.png,'base64') from sportmap.v6_feedback_images i join sportmap.v6_feedback f on f.id=i.id
  where i.id=ticket_id and sportmap.v6_feedback_open() and public.sportmap_account_access()
    and (f.author=auth.uid() or public.sportmap_is_admin())
$$;

create function public.sportmap_v6_latest_feedback_update() returns uuid
language sql stable security definer set search_path='' as $$
  select f.id from sportmap.v6_feedback f
  where sportmap.v6_feedback_open() and public.sportmap_account_access()
    and f.author=auth.uid() and f.published_at is not null
  order by f.published_at desc, f.id desc limit 1
$$;

create function sportmap.v6_feedback_live_revision(actor uuid) returns text
language sql stable set search_path='' as $$
  select max(published_at)::text from sportmap.v6_feedback where author=actor and sportmap.v6_feedback_open()
$$;

create function public.sportmap_v6_triage_feedback(ticket_id uuid, expected integer, status_value text,
  assignee uuid, tags_value text[], merge_target uuid, note_value text, reply_value text)
returns text language plpgsql security definer set search_path='' as $$
declare ticket sportmap.v6_feedback; target sportmap.v6_feedback; note_text text:=nullif(btrim(note_value),'');
  reply_text text:=nullif(btrim(reply_value),'');
begin
  if not sportmap.v6_feedback_open() or not public.sportmap_is_admin() then return 'forbidden'; end if;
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

create function public.sportmap_v6_delete_feedback(ticket_id uuid, expected integer, reason_value text)
returns text language plpgsql security definer set search_path='' as $$
begin
  if not sportmap.v6_feedback_open() or not public.sportmap_is_admin() then return 'forbidden'; end if;
  if coalesce(char_length(btrim(reason_value)),0) not between 3 and 160 then return 'invalid'; end if;
  delete from sportmap.v6_feedback where id=ticket_id and revision=expected;
  if not found then return 'conflict'; end if;
  insert into sportmap.admin_audit(actor,operation,target,reason) values(auth.uid(),'delete_feedback',ticket_id::text,btrim(reason_value));
  return 'saved';
end $$;

create function sportmap.v6_purge_feedback(retention_days integer) returns integer
language plpgsql security definer set search_path='' as $$
declare removed integer;
begin
  if retention_days is null or retention_days not between 7 and 730 then raise invalid_parameter_value; end if;
  delete from sportmap.v6_feedback where submitted_at<statement_timestamp()-make_interval(days=>retention_days);
  get diagnostics removed = row_count;
  delete from sportmap.v6_feedback_limits where hour_start<statement_timestamp()-interval '24 hours';
  return removed;
end $$;

revoke all on function sportmap.v6_feedback_open(), sportmap.v6_purge_feedback(integer), sportmap.v6_feedback_live_revision(uuid),
  public.sportmap_v6_latest_feedback_update(),
  public.sportmap_v6_submit_feedback(text,uuid,text,text,text,boolean,text,jsonb,text), public.sportmap_v6_feedback_list(boolean,uuid,uuid),
  public.sportmap_v6_feedback_image(uuid), public.sportmap_v6_triage_feedback(uuid,integer,text,uuid,text[],uuid,text,text),
  public.sportmap_v6_delete_feedback(uuid,integer,text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_v6_submit_feedback(text,uuid,text,text,text,boolean,text,jsonb,text) to anon,authenticated;
grant execute on function public.sportmap_v6_latest_feedback_update(),
  public.sportmap_v6_feedback_list(boolean,uuid,uuid),public.sportmap_v6_feedback_image(uuid),
  public.sportmap_v6_triage_feedback(uuid,integer,text,uuid,text[],uuid,text,text),public.sportmap_v6_delete_feedback(uuid,integer,text) to authenticated;
notify pgrst, 'reload schema';
