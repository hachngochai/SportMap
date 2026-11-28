drop function if exists public.sportmap_my_inbox_snapshot(bigint, bigint, boolean);
drop function if exists public.sportmap_my_account_snapshot(boolean, boolean, boolean, boolean, boolean, boolean, boolean);
drop function if exists public.sportmap_my_games_snapshot(boolean, boolean);
notify pgrst, 'reload schema';
