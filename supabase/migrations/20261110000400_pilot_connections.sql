alter table sportmap.countries add column pilot_journeys_enabled boolean not null default false;

-- The operator enrols only consenting pilot participants. Demo, QA and
-- unclassified accounts never contribute to these reports.
create table sportmap.pilot_player_enrolment (
  user_id uuid not null references auth.users on delete cascade,
  country_code text not null references sportmap.countries,
  primary key (user_id, country_code)
);
alter table sportmap.pilot_player_enrolment enable row level security;
revoke all on sportmap.pilot_player_enrolment from public, anon, authenticated, service_role, sportmap_discovery_reader;

create function sportmap.enrolled_pilot_player(actor uuid, country text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select from sportmap.pilot_player_enrolment m
    join auth.users u on u.id = m.user_id
    left join sportmap.player_profiles p on p.user_id = u.id
    where m.user_id = actor and m.country_code = country
      and not coalesce(p.is_demo, false) and not coalesce(u.raw_app_meta_data ? 'qa_run', false)
  )
$$;
revoke all on function sportmap.enrolled_pilot_player(uuid,text) from public, anon, authenticated, service_role, sportmap_discovery_reader;

create table sportmap.pilot_connection_attempts (
  invite_id uuid primary key,
  sender_id uuid not null,
  recipient_id uuid not null,
  country_code text not null,
  sport_id text not null references sportmap.sports,
  week_start date not null,
  invited_at timestamptz not null,
  accepted_at timestamptz check (accepted_at >= invited_at),
  foreign key (sender_id, country_code) references sportmap.pilot_player_enrolment on delete cascade,
  foreign key (recipient_id, country_code) references sportmap.pilot_player_enrolment on delete cascade
);
create index pilot_connection_sender_idx on sportmap.pilot_connection_attempts(sender_id,country_code);
create index pilot_connection_recipient_idx on sportmap.pilot_connection_attempts(recipient_id,country_code);
create index pilot_connection_week_idx on sportmap.pilot_connection_attempts(country_code,week_start);
create index pilot_connection_expiry_idx on sportmap.pilot_connection_attempts(invited_at);
alter table sportmap.pilot_connection_attempts enable row level security;
revoke all on sportmap.pilot_connection_attempts from public, anon, authenticated, service_role, sportmap_discovery_reader;

create function sportmap.capture_pilot_connection()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.id is distinct from new.id) then
    insert into sportmap.pilot_connection_attempts(invite_id,sender_id,recipient_id,country_code,sport_id,week_start,invited_at)
    select new.id, new.sender_id, new.recipient_id, c.country_code, new.sport_id,
      date_trunc('week', new.created_at at time zone c.time_zone)::date, new.created_at
    from sportmap.player_profiles s
    join sportmap.cities c on c.id = s.city_id
    join sportmap.countries co on co.code = c.country_code and co.pilot_journeys_enabled
    join sportmap.player_profiles r on r.user_id = new.recipient_id
    join sportmap.cities rc on rc.id = r.city_id and rc.country_code = c.country_code
    -- Lock enrolments while creating a dependent row, including opt-out races.
    join sportmap.pilot_player_enrolment se on se.user_id = s.user_id and se.country_code = c.country_code
    join sportmap.pilot_player_enrolment re on re.user_id = r.user_id and re.country_code = c.country_code
    where s.user_id = new.sender_id
      and sportmap.enrolled_pilot_player(s.user_id,c.country_code) and sportmap.enrolled_pilot_player(r.user_id,c.country_code)
    for key share of se,re
    on conflict do nothing;
  elsif new.status = 'accepted' and tg_op = 'UPDATE' and old.status = 'pending' then
    update sportmap.pilot_connection_attempts a set accepted_at = greatest(a.invited_at,clock_timestamp())
    from sportmap.countries co
    where a.invite_id = new.id and a.accepted_at is null and co.code = a.country_code and co.pilot_journeys_enabled;
  end if;
  return null;
end $$;

create trigger pilot_connection_transition after insert or update of id,status on sportmap.player_invites
  for each row execute function sportmap.capture_pilot_connection();
revoke all on function sportmap.capture_pilot_connection() from public, anon, authenticated, service_role, sportmap_discovery_reader;

create function sportmap_metrics.weekly_connections(country text, first_week date, weeks integer)
returns table (
  week_start date, invites bigint, observed_for_seven_days bigint, accepted_within_seven_days bigint,
  accepted_observed_for_thirty_days bigint, played_together_within_thirty_days bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  if country is null or country !~ '^[A-Z]{2}$' or first_week is null or not isfinite(first_week)
    or extract(isodow from first_week) <> 1 or weeks is null or weeks not between 1 and 12 then
    raise exception 'Expected a country, an ISO Monday and 1 to 12 weeks' using errcode = '22023';
  end if;
  return query
  with attempts as (
    select a.*, a.invited_at + interval '168 hours' <= now() as invite_observed,
      a.accepted_at between a.invited_at and a.invited_at + interval '168 hours' as accepted_in_time,
      a.accepted_at + interval '720 hours' <= now() as pair_observed
    from sportmap.pilot_connection_attempts a
    where a.country_code = country and a.week_start >= first_week and a.week_start < first_week + 7 * weeks
      and a.invited_at >= now() - interval '120 days'
      and sportmap.enrolled_pilot_player(a.sender_id,country) and sportmap.enrolled_pilot_player(a.recipient_id,country)
  ), counts as (
    select a.week_start, count(*) as invites, count(*) filter (where a.invite_observed) as observed,
      count(*) filter (where a.invite_observed and a.accepted_in_time) as accepted,
      count(*) filter (where a.accepted_in_time and a.pair_observed) as observed_pairs,
      count(*) filter (where a.accepted_in_time and a.pair_observed and exists (
        select from sportmap.participations sp
        join sportmap.participations rp on rp.game_id = sp.game_id and rp.player_id = a.recipient_id and rp.status = 'confirmed'
        join sportmap.attendance sa on sa.game_id = sp.game_id and sa.player_id = sp.player_id and sa.host_present and sa.player_present
        join sportmap.attendance ra on ra.game_id = rp.game_id and ra.player_id = rp.player_id and ra.host_present and ra.player_present
        join sportmap.games g on g.id = sp.game_id and g.sport_id = a.sport_id
        join sportmap.pilot_game_classification cls on cls.game_id = g.id and cls.category = 'real'
        join sportmap.venues v on v.id = g.venue_id
        join sportmap.cities c on c.id = v.city_id and c.country_code = a.country_code
        left join auth.users host on host.id = g.host_user_id
        left join sportmap.player_profiles hp on hp.user_id = g.host_user_id
        where sp.player_id = a.sender_id and sp.status = 'confirmed' and g.status = 'closed' and g.completed_at is not null
          and g.starts_at > a.accepted_at and g.starts_at <= a.accepted_at + interval '720 hours'
          and not coalesce(hp.is_demo,false) and not coalesce(host.raw_app_meta_data ? 'qa_run',false)
      )) as played
    from attempts a group by a.week_start
  )
  select first_week + 7 * n, coalesce(c.invites,0), coalesce(c.observed,0), coalesce(c.accepted,0),
    coalesce(c.observed_pairs,0), coalesce(c.played,0)
  from generate_series(0,weeks-1) n
  left join counts c on c.week_start = first_week + 7 * n
  order by n;
end $$;

revoke all on function sportmap_metrics.weekly_connections(text,date,integer)
  from public, anon, authenticated, service_role, sportmap_discovery_reader;
grant execute on function sportmap_metrics.weekly_connections(text,date,integer) to sportmap_pilot_metrics_reader;
