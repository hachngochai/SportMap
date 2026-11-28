-- A fourth-player search contains only one recruitable place for the whole
-- session. It cannot use the two-seat waitlist even after that place frees up.
create or replace function sportmap.pair_game_enabled(g sportmap.games)
returns boolean language sql stable set search_path='' as $$
  select g.sport_id in ('badminton','pickleball','tennis')
    and coalesce(g.sport_domain->>'formatId',g.game_choices->>'format')='doubles'
    and g.brief#>>'{tennis,recruitment}' is distinct from 'fill-fourth'
    and g.goalkeeper_slots is null
    and exists(select from sportmap.venues v join sportmap.cities c on c.id=v.city_id
      join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
      where v.id=g.venue_id and v.is_public)
$$;

notify pgrst,'reload schema';
