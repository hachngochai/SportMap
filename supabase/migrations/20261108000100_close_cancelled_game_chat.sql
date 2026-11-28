-- Revocation applies to legacy reads, history, previews and sends through the shared predicate.
create or replace function sportmap.can_read_game_chat(target_game_id text, actor uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from sportmap.games g
    join sportmap.venues v on v.id = g.venue_id and v.is_public
    join sportmap.cities c on c.id = v.city_id
    join sportmap.countries co on co.code = c.country_code and co.game_chat_enabled
    where g.id = target_game_id and g.status in ('open','closed')
      and actor is not null and (g.host_user_id = actor or exists (
        select from sportmap.participations p
        where p.game_id = g.id and p.player_id = actor and p.status = 'confirmed'
      ))
  )
$$;
