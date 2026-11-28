create or replace function public.sportmap_delete_my_account(confirmation text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); claims jsonb; issued text;
begin
  claims := nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  issued := claims ->> 'iat';
  if issued is null or issued !~ '^[0-9]{1,12}$' then return 'reauth'; end if;
  if extract(epoch from clock_timestamp()) - issued::numeric not between -60 and 300 then return 'reauth'; end if;
  -- Token refresh updates iat; only a recent signed OTP AMR proves reauthentication.
  if not exists (
    select from jsonb_array_elements(case when jsonb_typeof(claims -> 'amr') = 'array'
      then claims -> 'amr' else '[]'::jsonb end) method
    where method ->> 'method' = 'otp'
      and case when method ->> 'timestamp' ~ '^[0-9]{1,12}$'
        then extract(epoch from clock_timestamp()) - (method ->> 'timestamp')::numeric between -60 and 300
        else false end
  ) then return 'reauth'; end if;
  if actor is null or not exists (select from auth.users where id = actor) then return 'forbidden'; end if;
  if confirmation is distinct from 'DELETE' then return 'invalid'; end if;
  if not exists (select from sportmap.countries where core_features_enabled) then return 'unavailable'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:' || actor::text,0));
  -- Lock hosted games in stable order, then let existing FK/slot triggers clean up.
  perform 1 from sportmap.games where host_user_id = actor order by id for update;
  update sportmap.games set status = 'cancelled',cancellation_reason = 'other'
  where host_user_id = actor and status in ('open','closed') and starts_at > now();
  update sportmap.games set description = '' where host_user_id = actor;

  -- Keep report categories for operations while removing the account's content evidence.
  update sportmap.safety_reports r set evidence = ''
  where (r.target_kind = 'profile' and r.target_id in (select p.id::text from sportmap.player_profiles p where p.user_id = actor))
    or (r.target_kind = 'game' and r.target_id in (select g.id from sportmap.games g where g.host_user_id = actor))
    or (r.target_kind = 'direct_message' and r.target_id in (select m.id::text from sportmap.player_messages m where m.sender_id = actor))
    or (r.target_kind = 'game_message' and r.target_id in (select m.id::text from sportmap.game_messages m where m.sender_id = actor));
  delete from sportmap.user_notifications n where n.target_path in (
    select '/players/chat/' || i.id::text from sportmap.player_invites i where actor in (i.sender_id,i.recipient_id)
  );
  delete from auth.users where id = actor;
  return 'deleted';
end
$$;
