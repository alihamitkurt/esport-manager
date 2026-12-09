create or replace function private.can_access_friend_presence(p_topic text, p_publish boolean default false)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_profile_id text;
  v_target_profile_id text;
begin
  if auth.uid() is null or p_topic is null or p_topic !~ '^friend-presence:[A-Za-z0-9_-]{1,128}$' then
    return false;
  end if;

  -- "friend-presence:" is 16 characters; the profile ID starts at 17.
  v_target_profile_id := pg_catalog.substr(p_topic, 17);

  select profile.id into v_profile_id
  from public.profiles profile
  where profile.auth_user_id = auth.uid()
    and profile.status = 'active'
    and profile.deleted_at is null;

  if v_profile_id is null then return false; end if;
  if p_publish then return v_profile_id = v_target_profile_id; end if;
  if v_profile_id = v_target_profile_id then return true; end if;

  return exists (
    select 1 from public.friendships friendship
    where friendship.status = 'accepted'
      and (
        (friendship.profile_low_id = v_profile_id and friendship.profile_high_id = v_target_profile_id)
        or
        (friendship.profile_high_id = v_profile_id and friendship.profile_low_id = v_target_profile_id)
      )
  );
end;
$function$;

revoke all on function private.can_access_friend_presence(text, boolean) from public, anon, authenticated;
grant execute on function private.can_access_friend_presence(text, boolean) to authenticated;
