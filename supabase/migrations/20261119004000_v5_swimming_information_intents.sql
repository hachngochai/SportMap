alter table sportmap.play_intents drop constraint play_intents_purpose_check;
alter table sportmap.play_intents add constraint play_intents_purpose_check check (
  purpose in ('session','regular') or (purpose='opponent' and sport_id in ('football','basketball'))
  or (purpose in ('learn-swimming','open-water-info') and sport_id='swimming' and status<>'converted' and game_id is null)
);

create or replace function sportmap.sportmap_create_play_intent_v2(
  request_id uuid,target_sport text,target_city text,intent_text text,preferred text,target_purpose text
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  existing sportmap.play_intents%rowtype;
  clean_text text:=btrim(replace(replace(intent_text,chr(13)||chr(10),chr(10)),chr(13),chr(10)));
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if target_purpose is null or target_purpose not in ('session','regular','opponent','learn-swimming','open-water-info')
    or target_purpose in ('learn-swimming','open-water-info') and not coalesce(target_sport='swimming' and exists(
      select from sportmap.cities c where c.id=target_city and sportmap.session_location_capability(c.country_code)=1),false)
    or target_purpose='opponent' and not coalesce(target_sport in ('football','basketball'),false)
    or request_id is null or intent_text is null or char_length(clean_text) not between 1 and 500
    or not sportmap.valid_game_description(clean_text) or preferred is null
    or preferred not in ('flexible','weekday-evening','weekend')
    or not exists(select from sportmap.sports s where s.id=target_sport)
    or not exists(select from sportmap.cities c join sportmap.countries co on co.code=c.country_code
      where c.id=target_city and co.core_features_enabled)
  then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:intent:'||actor::text,0));
  select * into existing from sportmap.play_intents where id=request_id;
  if found then return case when existing.host_id=actor and existing.sport_id=target_sport
    and existing.city_id=target_city and existing.description=clean_text and existing.preferred_time=preferred
    and existing.purpose=target_purpose then 'saved' else 'unavailable' end; end if;
  if (select count(*) from sportmap.play_intents where host_id=actor and status='open' and expires_at>now())>=10
    then return 'limited'; end if;
  insert into sportmap.play_intents(id,host_id,sport_id,city_id,description,preferred_time,purpose)
  values(request_id,actor,target_sport,target_city,clean_text,preferred,target_purpose) on conflict(id) do nothing;
  return case when found then 'saved' else 'unavailable' end;
end
$$;
notify pgrst,'reload schema';
