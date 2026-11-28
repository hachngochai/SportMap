create table sportmap.session_templates (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null references auth.users on delete cascade,
  country_code text not null references sportmap.countries,
  source_game_id text not null,
  defaults jsonb not null,
  unique (owner_user_id, source_game_id)
);
create index session_templates_owner_idx on sportmap.session_templates (owner_user_id, country_code, id desc);
alter table sportmap.session_templates enable row level security;
revoke all on sportmap.session_templates from public, anon, authenticated, sportmap_discovery_reader;
revoke all on sequence sportmap.session_templates_id_seq from public, anon, authenticated, sportmap_discovery_reader;

-- A template is a private copy of the host's reusable settings. The projection
-- never reads attendance, payment records, invitations, or schedule history.
create function sportmap.session_creation_defaults(target_country text, source_game text) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'version',1,'sport',g.sport_id,'title',left(g.title_vi,96),'preset',p.preset_id,
    'description',coalesce(g.description,''),'assessment',g.sport_domain,'choices',g.game_choices,
    'capacity',case when cap.game_id is not null then jsonb_build_object(
      'hostPlays',cap.host_plays,'participantLimit',cap.participant_limit,'simultaneous',cap.simultaneous) end,
    'positions',case when g.goalkeeper_slots is not null then jsonb_build_object(
      'goalkeeper',g.goalkeeper_slots,'outfield',g.outfield_slots) end,
    'location',case when v.is_public then jsonb_build_object(
      'kind',coalesce(v.session_kind,'catalog'),'venueId',v.id,'cityId',v.city_id,
      'name',v.name,'address',v.area,'available',true,
      'point',jsonb_build_object('lng',extensions.st_x(v.point),'lat',extensions.st_y(v.point))) end,
    'brief',(g.brief - 'booking')
      || case when g.brief#>>'{basketball,access}'='host-arranged'
        then jsonb_build_object('basketball',g.brief->'basketball' || '{"access":"unknown"}'::jsonb) else '{}'::jsonb end
      || case when g.brief#>>'{swimming,access,kind}'='host-reserved'
        then jsonb_build_object('swimming',g.brief->'swimming' || '{"access":{"kind":"unknown"}}'::jsonb) else '{}'::jsonb end)
  from sportmap.games g
  join sportmap.venues v on v.id=g.venue_id
  join sportmap.cities city on city.id=v.city_id and city.country_code=target_country
  left join sportmap.session_capacity cap on cap.game_id=g.id
  left join sportmap.game_session_presets p on p.game_id=g.id
  where g.id=source_game and g.host_user_id=auth.uid() and public.sportmap_account_access()
    and sportmap.session_location_capability(target_country)=1
$$;
revoke all on function sportmap.session_creation_defaults(text,text) from public, anon, authenticated, sportmap_discovery_reader;

create function public.sportmap_session_template(target_country text, source_game text, template_id bigint)
returns jsonb language sql stable security definer set search_path='' as $$
  select case when source_game is not null and template_id is null
    then sportmap.session_creation_defaults(target_country,source_game)
    when source_game is null and template_id is not null then (
      select case when v.is_public is true then t.defaults else t.defaults || '{"location":null}'::jsonb end
      from sportmap.session_templates t
      left join sportmap.venues v on v.id=t.defaults#>>'{location,venueId}'
      where t.id=template_id and t.owner_user_id=auth.uid() and t.country_code=target_country
        and public.sportmap_account_access() and sportmap.session_location_capability(target_country)=1)
    end
$$;

create function public.sportmap_my_session_templates(target_country text, before_id bigint)
returns table(id text, sport text, title text) language sql stable security definer set search_path='' as $$
  select t.id::text, t.defaults->>'sport', t.defaults->>'title'
  from sportmap.session_templates t
  where t.owner_user_id=auth.uid() and t.country_code=target_country and public.sportmap_account_access()
    and sportmap.session_location_capability(target_country)=1 and (before_id is null or t.id<before_id)
  order by t.id desc limit 21
$$;

create function public.sportmap_save_session_template(target_country text, source_game text)
returns text language plpgsql security definer set search_path='' as $$
declare snapshot jsonb;
begin
  snapshot:=sportmap.session_creation_defaults(target_country,source_game);
  if snapshot is null then return 'forbidden'; end if;
  insert into sportmap.session_templates(owner_user_id,country_code,source_game_id,defaults)
  values(auth.uid(),target_country,source_game,snapshot) on conflict (owner_user_id,source_game_id) do nothing;
  return 'saved';
end
$$;

create function public.sportmap_remove_session_template(target_country text, template_id bigint)
returns text language plpgsql security definer set search_path='' as $$
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(target_country) is distinct from 1
    then return 'forbidden'; end if;
  delete from sportmap.session_templates t where t.id=template_id and t.owner_user_id=auth.uid() and t.country_code=target_country;
  return 'removed';
end
$$;

revoke all on function public.sportmap_session_template(text,text,bigint),
  public.sportmap_my_session_templates(text,bigint),public.sportmap_save_session_template(text,text),
  public.sportmap_remove_session_template(text,bigint) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_session_template(text,text,bigint),
  public.sportmap_my_session_templates(text,bigint),public.sportmap_save_session_template(text,text),
  public.sportmap_remove_session_template(text,bigint) to authenticated;
notify pgrst,'reload schema';
