-- Return the same catalog generation used by the recommendation cursor. A
-- browser can tell whether its displayed page already includes a live change.
create or replace function public.sportmap_v6_recommendation_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select sportmap.v6_recommendation_context(p.user_id)
    || jsonb_build_object('catalogRevision',coalesce(r.revision,0)::text)
  from sportmap.player_profiles p
  left join sportmap.v6_catalog_revisions r on r.city_id=p.city_id
  where p.user_id=auth.uid() and public.sportmap_account_access()
    and exists(select from sportmap.v6_capability where enabled)
$$;

notify pgrst, 'reload schema';
