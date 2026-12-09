begin;

create table public.friendships (
  id text primary key,
  profile_low_id text not null references public.profiles(id) on delete cascade,
  profile_high_id text not null references public.profiles(id) on delete cascade,
  requested_by_profile_id text not null references public.profiles(id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  responded_at timestamptz,
  constraint friendships_pair_order_check check (profile_low_id < profile_high_id),
  constraint friendships_requester_in_pair_check check (requested_by_profile_id in (profile_low_id, profile_high_id)),
  constraint friendships_not_self_check check (profile_low_id <> profile_high_id),
  constraint friendships_status_check check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  constraint friendships_pair_unique unique (profile_low_id, profile_high_id)
);
create index friendships_low_status_idx on public.friendships(profile_low_id, status);
create index friendships_high_status_idx on public.friendships(profile_high_id, status);
alter table public.friendships enable row level security;

create or replace function public.send_friend_request(p_player_code text)
returns text language plpgsql security definer set search_path = ''
as $function$
declare
  v_auth_user_id uuid := auth.uid();
  v_my_profile_id text;
  v_target_profile_id text;
  v_target_auth_user_id uuid;
  v_low text;
  v_high text;
  v_friendship_id text;
  v_existing_status text;
  v_existing_requester text;
  v_notice_type text;
begin
  if v_auth_user_id is null then raise exception 'An authenticated session is required' using errcode = '28000'; end if;
  select profile.id into v_my_profile_id from public.profiles profile
  where profile.auth_user_id = v_auth_user_id and profile.status = 'active' and profile.deleted_at is null;
  if not found then raise exception 'An active player profile is required' using errcode = 'P0001'; end if;
  if pg_catalog.upper(pg_catalog.btrim(coalesce(p_player_code, ''))) !~ '^CA-[A-Z0-9]{6}$'
    then raise exception 'Oyuncu kodu CA-XXXXXX biçiminde olmalıdır.' using errcode = '22023'; end if;
  select profile.id, profile.auth_user_id into v_target_profile_id, v_target_auth_user_id
  from public.player_code_registry registry join public.profiles profile on profile.id = registry.profile_id
  where registry.player_code = pg_catalog.upper(pg_catalog.btrim(p_player_code))
    and profile.auth_user_id is not null and profile.status = 'active' and profile.is_public and profile.deleted_at is null;
  if not found then raise exception 'Oyuncu bulunamadı veya arkadaşlık isteği kabul edilemiyor.' using errcode = 'P0001'; end if;
  if v_target_profile_id = v_my_profile_id then raise exception 'Kendine arkadaşlık isteği gönderemezsin.' using errcode = 'P0001'; end if;
  v_low := least(v_my_profile_id, v_target_profile_id);
  v_high := greatest(v_my_profile_id, v_target_profile_id);
  select friendship.id, friendship.status, friendship.requested_by_profile_id
    into v_friendship_id, v_existing_status, v_existing_requester
  from public.friendships friendship where friendship.profile_low_id = v_low and friendship.profile_high_id = v_high for update;
  if found then
    if v_existing_status = 'accepted' then raise exception 'Bu oyuncu zaten arkadaşın.' using errcode = 'P0001';
    elsif v_existing_status = 'pending' and v_existing_requester = v_my_profile_id
      then raise exception 'Bu oyuncuya zaten bekleyen bir isteğin var.' using errcode = 'P0001';
    elsif v_existing_status = 'pending' then
      update public.friendships set status = 'accepted', responded_at = pg_catalog.now(), updated_at = pg_catalog.now() where id = v_friendship_id;
      v_notice_type := 'friend_request_accepted';
    else
      update public.friendships set requested_by_profile_id = v_my_profile_id, status = 'pending',
        created_at = pg_catalog.now(), updated_at = pg_catalog.now(), responded_at = null where id = v_friendship_id;
      v_notice_type := 'friend_request';
    end if;
  else
    v_friendship_id := 'friend_' || pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
    insert into public.friendships(id, profile_low_id, profile_high_id, requested_by_profile_id, status)
    values (v_friendship_id, v_low, v_high, v_my_profile_id, 'pending');
    v_notice_type := 'friend_request';
  end if;
  if v_notice_type is not null then
    insert into public.notifications(id, user_id, type, title, body, payload)
    values (
      'notification_' || pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''),
      v_target_auth_user_id, v_notice_type,
      case when v_notice_type = 'friend_request_accepted' then 'Arkadaşlık isteğin kabul edildi' else 'Yeni arkadaşlık isteği' end,
      case when v_notice_type = 'friend_request_accepted' then 'Gönderdiğin arkadaşlık isteği kabul edildi.' else 'Sana yeni bir arkadaşlık isteği gönderildi.' end,
      pg_catalog.jsonb_build_object('friendship_id', v_friendship_id)
    );
  end if;
  return v_friendship_id;
end;
$function$;

create or replace function public.list_my_friendships()
returns table(friendship_id text, relationship text, player_code text, username text, nickname text, avatar_url text, created_at timestamptz)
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
    friendship.created_at
  from public.friendships friendship
  join public.profiles other_profile on other_profile.id =
    case when friendship.profile_low_id = v_profile_id then friendship.profile_high_id else friendship.profile_low_id end
  join public.player_code_registry registry on registry.profile_id = other_profile.id
  where (friendship.profile_low_id = v_profile_id or friendship.profile_high_id = v_profile_id)
    and friendship.status in ('pending', 'accepted') and other_profile.status = 'active' and other_profile.deleted_at is null
  order by case when friendship.status = 'accepted' then 0 else 1 end, friendship.created_at desc;
end;
$function$;

create or replace function public.respond_to_friend_request(p_friendship_id text, p_accept boolean)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_profile_id text; v_sender_profile_id text; v_sender_auth_user_id uuid; v_saved_id text;
begin
  if auth.uid() is null then raise exception 'An authenticated session is required' using errcode = '28000'; end if;
  select profile.id into v_profile_id from public.profiles profile
  where profile.auth_user_id = auth.uid() and profile.status = 'active' and profile.deleted_at is null;
  if not found then raise exception 'An active player profile is required' using errcode = 'P0001'; end if;
  update public.friendships friendship
  set status = case when p_accept then 'accepted' else 'rejected' end, responded_at = pg_catalog.now(), updated_at = pg_catalog.now()
  where friendship.id = p_friendship_id and friendship.status = 'pending'
    and friendship.requested_by_profile_id <> v_profile_id
    and (friendship.profile_low_id = v_profile_id or friendship.profile_high_id = v_profile_id)
  returning friendship.requested_by_profile_id, friendship.id into v_sender_profile_id, v_saved_id;
  if not found then raise exception 'Bekleyen arkadaşlık isteği bulunamadı.' using errcode = 'P0001'; end if;
  select profile.auth_user_id into v_sender_auth_user_id from public.profiles profile where profile.id = v_sender_profile_id;
  if v_sender_auth_user_id is not null then
    insert into public.notifications(id, user_id, type, title, body, payload)
    values (
      'notification_' || pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''),
      v_sender_auth_user_id,
      case when p_accept then 'friend_request_accepted' else 'friend_request_rejected' end,
      case when p_accept then 'Arkadaşlık isteğin kabul edildi' else 'Arkadaşlık isteğin reddedildi' end,
      case when p_accept then 'Gönderdiğin arkadaşlık isteği kabul edildi.' else 'Gönderdiğin arkadaşlık isteği reddedildi.' end,
      pg_catalog.jsonb_build_object('friendship_id', v_saved_id)
    );
  end if;
end;
$function$;

create or replace function public.cancel_friend_request(p_friendship_id text)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_profile_id text;
begin
  if auth.uid() is null then raise exception 'An authenticated session is required' using errcode = '28000'; end if;
  select profile.id into v_profile_id from public.profiles profile
  where profile.auth_user_id = auth.uid() and profile.status = 'active' and profile.deleted_at is null;
  delete from public.friendships friendship where friendship.id = p_friendship_id
    and friendship.status = 'pending' and friendship.requested_by_profile_id = v_profile_id;
  if not found then raise exception 'İptal edilebilecek bekleyen bir istek bulunamadı.' using errcode = 'P0001'; end if;
end;
$function$;

create or replace function public.remove_friend(p_friendship_id text)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_profile_id text;
begin
  if auth.uid() is null then raise exception 'An authenticated session is required' using errcode = '28000'; end if;
  select profile.id into v_profile_id from public.profiles profile
  where profile.auth_user_id = auth.uid() and profile.status = 'active' and profile.deleted_at is null;
  delete from public.friendships friendship where friendship.id = p_friendship_id
    and friendship.status = 'accepted' and (friendship.profile_low_id = v_profile_id or friendship.profile_high_id = v_profile_id);
  if not found then raise exception 'Arkadaşlık kaydı bulunamadı.' using errcode = 'P0001'; end if;
end;
$function$;

revoke all on public.friendships from public, anon, authenticated;
revoke all on function public.send_friend_request(text) from public, anon, authenticated;
revoke all on function public.list_my_friendships() from public, anon, authenticated;
revoke all on function public.respond_to_friend_request(text, boolean) from public, anon, authenticated;
revoke all on function public.cancel_friend_request(text) from public, anon, authenticated;
revoke all on function public.remove_friend(text) from public, anon, authenticated;
grant execute on function public.send_friend_request(text) to authenticated;
grant execute on function public.list_my_friendships() to authenticated;
grant execute on function public.respond_to_friend_request(text, boolean) to authenticated;
grant execute on function public.cancel_friend_request(text) to authenticated;
grant execute on function public.remove_friend(text) to authenticated;

commit;
