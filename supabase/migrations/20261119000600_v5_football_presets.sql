-- Add a format. Existing assessments retain their system, version and meaning.
update sportmap.sport_domain_catalog
set definition=jsonb_set(definition,'{disciplines,0,formats}',
  definition#>'{disciplines,0,formats}' || '[{"id":"futsal","label":"Futsal"}]'::jsonb)
where sport_id='football' and version=1;

create table sportmap.session_preset_catalog (
  sport_id text not null references sportmap.sports,
  preset_id text not null,
  version integer not null,
  default_format text not null,
  default_purpose text not null,
  primary key(sport_id,preset_id,version)
);
insert into sportmap.session_preset_catalog values
  ('football','recruit',1,'7v7','social'),
  ('football','internal',1,'5v5','practice');
alter table sportmap.session_preset_catalog enable row level security;
revoke all on sportmap.session_preset_catalog from public, anon, authenticated, sportmap_discovery_reader;

create table sportmap.game_session_presets (
  game_id text primary key references sportmap.games on delete cascade,
  sport_id text not null,
  preset_id text not null,
  version integer not null,
  creation_fingerprint bytea not null,
  foreign key(sport_id,preset_id,version) references sportmap.session_preset_catalog
);
alter table sportmap.game_session_presets enable row level security;
revoke all on sportmap.game_session_presets from public, anon, authenticated, sportmap_discovery_reader;

create function public.sportmap_create_preset_session(
  request_id uuid, target_country text, target_sport_id text, location jsonb, local_start timestamp,
  slots integer, game_level text, game_choices jsonb, game_description text, game_brief jsonb, source_intent uuid,
  game_domain jsonb, goalkeepers integer, outfield_players integer, capacity jsonb, offline_guests jsonb,
  preset text, preset_version integer, game_name text
) returns text language plpgsql security definer set search_path='' as $$
declare
  new_game text := 'game-' || request_id::text;
  title text := btrim(game_name);
  outcome text;
  old_fingerprint bytea;
  fingerprint bytea:=sha256(convert_to(jsonb_build_array(preset,preset_version,title)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if title is null or char_length(title) not between 3 and 96 or title ~ '[[:cntrl:]]'
    or not sportmap.valid_game_description(title)
    or not exists(select from sportmap.session_preset_catalog c
      where c.sport_id=target_sport_id and c.preset_id=preset and c.version=preset_version)
  then return 'invalid_preset'; end if;

  outcome:=public.sportmap_create_session_v2(request_id,target_country,target_sport_id,location,local_start,slots,
    game_level,game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players,capacity,offline_guests);
  if outcome is distinct from 'created' then return outcome; end if;
  select creation_fingerprint into old_fingerprint from sportmap.game_session_presets where game_id=new_game;
  if found then return case when old_fingerprint=fingerprint then 'created' else 'invalid_preset' end; end if;

  insert into sportmap.game_session_presets values(new_game,target_sport_id,preset,preset_version,fingerprint);
  update sportmap.games set title_vi=title,title_en=title where id=new_game;
  return 'created';
end
$$;
revoke all on function public.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)
to authenticated;
notify pgrst, 'reload schema';
