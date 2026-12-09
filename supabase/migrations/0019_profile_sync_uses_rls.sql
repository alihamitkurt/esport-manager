begin;

alter function public.save_my_player_profile(
  text, text, text, text, text, text, boolean, boolean, boolean, boolean, boolean, jsonb, jsonb
) security invoker;

revoke all on function public.save_my_player_profile(
  text, text, text, text, text, text, boolean, boolean, boolean, boolean, boolean, jsonb, jsonb
) from public, anon;
grant execute on function public.save_my_player_profile(
  text, text, text, text, text, text, boolean, boolean, boolean, boolean, boolean, jsonb, jsonb
) to authenticated;

commit;
