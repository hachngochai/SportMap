-- Classify detail guidance using the same visibility as the public game page.
create function sportmap.public_game_sport(target_id text)
returns text language sql stable security definer set search_path = '' as $$
  select g.sport_id
  from sportmap.games g
  where g.id=target_id and exists (select from sportmap.public_game(target_id))
$$;
revoke all on function sportmap.public_game_sport(text) from public,anon,authenticated;
grant execute on function sportmap.public_game_sport(text) to sportmap_discovery_reader;
