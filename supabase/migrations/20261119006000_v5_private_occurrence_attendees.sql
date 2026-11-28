create function public.sportmap_private_occurrence_attendees(country text, target_group uuid, target_occurrence uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((
    select jsonb_agg(m.alias order by lower(m.alias),m.user_id)
    from sportmap.sport_group_rsvps r
    join sportmap.sport_group_members m on m.group_id=r.group_id and m.user_id=r.user_id and m.approved
    where r.occurrence_id=o.id and r.group_id=g.id
      and not sportmap.group_blocked(g.owner_id,m.user_id)
  ),'[]'::jsonb)
  from sportmap.sport_group_occurrences o
  join sportmap.sport_groups g on g.id=o.group_id
  join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  where o.id=target_occurrence and o.group_id=target_group
    and o.game_id is null and not o.cancelled and o.starts_at>now()
    and g.owner_id=auth.uid() and public.sportmap_account_access()
    and sportmap.session_location_capability(country)=1
$$;

revoke all on function public.sportmap_private_occurrence_attendees(text,uuid,uuid)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_private_occurrence_attendees(text,uuid,uuid) to authenticated;
notify pgrst,'reload schema';
