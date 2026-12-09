begin;

drop function if exists public.list_my_friendships();
create or replace function public.list_my_friendships()
returns table(friendship_id text, relationship text, player_code text, username text, nickname text, avatar_url text, created_at timestamptz, presence_key text)
language plpgsql stable security definer set search_path = ''
as $function$
declare v_profile_id text;
begin
  if auth.uid() is null then raise exception 'An authenticated session is required' using errcode = '28000'; end if;
  select profile.id into v_profile_id from public.profiles profile
  where profile.auth_user_id = auth.uid() and profile.status = 'active' and profile.deleted_at is null;
  if not found then raise exception 'An active player profile is required' using errcode = 'P0001'; end if;
  return query
  select friendship.id,
    case when friendship.status = 'accepted' then 'friend'
      when friendship.requested_by_profile_id = v_profile_id then 'outgoing' else 'incoming' end,
    registry.player_code,
    case when other_profile.is_public then other_profile.username else null end,
    case when other_profile.is_public then other_profile.nickname else null end,
    case when other_profile.is_public and other_profile.avatar_path ~* '^https?://[^/?#@]+(/[^?#]*)?$'
      then other_profile.avatar_path else null end,
    friendship.created_at,
    case when friendship.status = 'accepted' then other_profile.id else null end
  from public.friendships friendship
  join public.profiles other_profile on other_profile.id =
    case when friendship.profile_low_id = v_profile_id then friendship.profile_high_id else friendship.profile_low_id end
  join public.player_code_registry registry on registry.profile_id = other_profile.id
  where (friendship.profile_low_id = v_profile_id or friendship.profile_high_id = v_profile_id)
    and friendship.status in ('pending','accepted') and other_profile.status = 'active' and other_profile.deleted_at is null
  order by case when friendship.status = 'accepted' then 0 else 1 end, friendship.created_at desc;
end;
$function$;
revoke all on function public.list_my_friendships() from public, anon, authenticated;
grant execute on function public.list_my_friendships() to authenticated;

create or replace function public.can_access_friend_presence(p_topic text, p_publish boolean default false)
returns boolean language plpgsql stable security definer set search_path = ''
as $function$
declare v_profile_id text; v_target_profile_id text;
begin
  if auth.uid() is null or p_topic is null or p_topic !~ '^friend-presence:[A-Za-z0-9_-]{1,128}$' then return false; end if;
  v_target_profile_id := pg_catalog.substr(p_topic, 16);
  select profile.id into v_profile_id from public.profiles profile
  where profile.auth_user_id = auth.uid() and profile.status = 'active' and profile.deleted_at is null;
  if v_profile_id is null then return false; end if;
  if p_publish then return v_profile_id = v_target_profile_id; end if;
  if v_profile_id = v_target_profile_id then return true; end if;
  return exists (
    select 1 from public.friendships friendship
    where friendship.status = 'accepted'
      and ((friendship.profile_low_id = v_profile_id and friendship.profile_high_id = v_target_profile_id)
        or (friendship.profile_high_id = v_profile_id and friendship.profile_low_id = v_target_profile_id))
  );
end;
$function$;
revoke all on function public.can_access_friend_presence(text, boolean) from public, anon, authenticated;
grant execute on function public.can_access_friend_presence(text, boolean) to authenticated;

drop policy if exists "friends can read friend presence" on realtime.messages;
drop policy if exists "users can publish own friend presence" on realtime.messages;
create policy "friends can read friend presence" on realtime.messages
for select to authenticated using (extension = 'presence' and public.can_access_friend_presence(realtime.topic(), false));
create policy "users can publish own friend presence" on realtime.messages
for insert to authenticated with check (extension = 'presence' and public.can_access_friend_presence(realtime.topic(), true));
grant usage on schema realtime to authenticated;
grant select, insert on realtime.messages to authenticated;

commit;
