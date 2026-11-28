-- Keep the existing games RLS and column grants. The reader can only see this
-- limited projection of published, future games whose waitlist is enabled.
create view sportmap.discovery_waitlist_games with (security_barrier = true) as
select g.id, g.sport_id, g.venue_id, g.title_vi, g.title_en, g.starts_at,
  g.open_slots, g.level, g.brief, g.game_choices, g.accepts_requests
from sportmap.games g
join sportmap.venues v on v.id = g.venue_id
join sportmap.cities c on c.id = v.city_id
join sportmap.countries country on country.code = c.country_code
where v.is_public
  and country.waitlist_enabled
  and g.status = 'open'
  and g.accepts_requests
  and g.open_slots = 0
  and g.starts_at > statement_timestamp()
  and g.starts_at <= statement_timestamp() + interval '30 days';

revoke all on sportmap.discovery_waitlist_games from public, anon, authenticated, sportmap_discovery_reader;
grant select on sportmap.discovery_waitlist_games to sportmap_discovery_reader;

create index games_waitlist_venue_start_idx on sportmap.games (venue_id, starts_at)
  where status = 'open' and accepts_requests and open_slots = 0;
