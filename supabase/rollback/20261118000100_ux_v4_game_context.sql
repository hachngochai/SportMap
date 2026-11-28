-- Roll application back first. Keep additive functions and data; revoke new RPC.
revoke execute on function public.sportmap_game_view_context(text,boolean) from authenticated;
notify pgrst,'reload schema';
