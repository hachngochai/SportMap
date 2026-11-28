-- Additive projections. No user, venue or game is rewritten.
create function sportmap.public_game_facts(target_game text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('address',v.area,'sport_name',s.name_vi,'has_host',g.host_user_id is not null)
 from sportmap.games g join sportmap.venues v on v.id=g.venue_id join sportmap.sports s on s.id=g.sport_id
 where g.id=target_game and exists(select from sportmap.public_game(target_game))
$$;
revoke all on function sportmap.public_game_facts(text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.public_game_facts(text) to sportmap_discovery_reader;

create function public.sportmap_game_view_context(target_game text,include_cover boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();game sportmap.games%rowtype;profile sportmap.player_profiles%rowtype;organizer jsonb;is_host boolean;country sportmap.countries%rowtype;
begin
 if actor is null or not public.sportmap_account_access() then return null;end if;
 select * into game from sportmap.games where id=target_game and exists(select from sportmap.public_game(target_game));
 if not found then return null;end if;
 select co.* into country from sportmap.venues v join sportmap.cities c on c.id=v.city_id join sportmap.countries co on co.code=c.country_code where v.id=game.venue_id;
 is_host:=game.host_user_id=actor;
 organizer:=jsonb_build_object('status',case when game.host_user_id is null then 'missing' else 'private' end);
 if game.host_user_id is not null then
  select * into profile from sportmap.player_profiles p where p.user_id=game.host_user_id and (is_host or sportmap.aa_public_recipient(actor,p.id)=game.host_user_id);
  if found then
   organizer:=jsonb_build_object('status','visible','name',coalesce(nullif(profile.display_name,''),'Bạn chơi '||upper(left(profile.id::text,6))),'href',case when is_host then '/account' else '/players/'||profile.id::text end,'has_avatar',case when is_host then false else public.sportmap_avatar_finder_current(actor,profile.id,game.sport_id) is not null end);
   if not is_host and (organizer->>'has_avatar')::boolean then organizer:=organizer||jsonb_build_object('avatar','/api/players/avatar/'||profile.id::text||'/'||game.sport_id);end if;
  end if;
 end if;
 return jsonb_build_object('isHost',coalesce(is_host,false),'canChat',public.sportmap_can_use_game_chat(target_game),'chatEnabled',country.game_chat_enabled,'canReport',country.safety_reports_enabled,'organizer',organizer,'cover',case when include_cover then public.sportmap_game_cover_access(target_game) else null end);
end $$;
revoke all on function public.sportmap_game_view_context(text,boolean) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_game_view_context(text,boolean) to authenticated;
notify pgrst,'reload schema';
