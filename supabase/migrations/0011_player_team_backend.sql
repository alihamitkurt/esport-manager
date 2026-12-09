begin;

-- This registry deliberately has no profile FK: Auth deletion may cascade the
-- profile row, but the code must remain reserved permanently.
create table public.player_code_registry (
  profile_id text primary key,
  player_code text not null unique,
  created_at timestamptz not null default pg_catalog.now(),
  constraint player_code_registry_format_check
    check (player_code ~ '^CA-[A-Z0-9]{6}$')
);

alter table public.player_code_registry enable row level security;
revoke all on table public.player_code_registry from public, anon, authenticated;

-- Profile ownership is established only by the authenticated provisioning RPC.
revoke insert on table public.profiles from public, anon, authenticated;
revoke insert (id, auth_user_id, username, nickname, avatar_path, bio,
  is_public, show_real_name, show_university, show_game_accounts, show_social_links)
  on table public.profiles from public, anon, authenticated;
drop policy if exists profiles_insert_own on public.profiles;

-- Keep read access compatible with 0008 while routing all writes through RPCs.
revoke all on table public.teams from public, anon, authenticated;
grant select (id, university_id, game_id, name, tag, description, logo_path,
  visibility, status, created_at, updated_at)
  on public.teams to authenticated;

revoke all on table public.team_memberships from public, anon, authenticated;
grant select on public.team_memberships to authenticated;
drop policy if exists team_memberships_self_transition on public.team_memberships;

revoke all on table public.notifications from public, anon, authenticated;
grant select, update (read_at), delete on public.notifications to authenticated;

create function public.ensure_my_profile()
returns table (profile_id text, player_code text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid;
  v_profile_id text;
  v_player_code text;
  v_candidate text;
  v_random_bytes bytea;
  v_suffix text;
  v_alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  v_attempt integer;
  v_index integer;
begin
  v_auth_user_id := auth.uid();
  if v_auth_user_id is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  select profile.id
    into v_profile_id
  from public.profiles as profile
  where profile.auth_user_id = v_auth_user_id
    and profile.status = 'active'
    and profile.deleted_at is null;

  if not found then
    for v_attempt in 1..5 loop
      v_profile_id := 'player_' ||
        pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');

      if exists (
        select 1
        from public.player_code_registry as registry
        where registry.profile_id = v_profile_id
      ) then
        v_profile_id := null;
        continue;
      end if;

      begin
        insert into public.profiles (id, auth_user_id, nickname)
        values (v_profile_id, v_auth_user_id, 'Oyuncu')
        on conflict (auth_user_id) do nothing;
      exception
        when unique_violation then
          null;
      end;

      select profile.id
        into v_profile_id
      from public.profiles as profile
      where profile.auth_user_id = v_auth_user_id
        and profile.status = 'active'
        and profile.deleted_at is null;

      if found then
        exit;
      end if;
      v_profile_id := null;
    end loop;

    if v_profile_id is null then
      raise exception 'An active player profile could not be created'
        using errcode = 'P0001';
    end if;
  end if;

  select registry.player_code
    into v_player_code
  from public.player_code_registry as registry
  where registry.profile_id = v_profile_id;

  if found then
    return query select v_profile_id, v_player_code;
    return;
  end if;

  for v_attempt in 1..20 loop
    v_random_bytes := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
    v_suffix := '';

    for v_index in 0..5 loop
      v_suffix := v_suffix || pg_catalog.substr(
        v_alphabet,
        (pg_catalog.get_byte(v_random_bytes, v_index) % 36) + 1,
        1
      );
    end loop;

    v_candidate := 'CA-' || v_suffix;

    insert into public.player_code_registry (profile_id, player_code)
    values (v_profile_id, v_candidate)
    on conflict do nothing;

    select registry.player_code
      into v_player_code
    from public.player_code_registry as registry
    where registry.profile_id = v_profile_id;

    if found then
      return query select v_profile_id, v_player_code;
      return;
    end if;
  end loop;

  raise exception 'A unique player code could not be allocated'
    using errcode = 'P0001';
end;
$function$;

create function public.create_player_team(
  p_team_id text,
  p_name text,
  p_game_id text,
  p_tag text default null,
  p_description text default '',
  p_logo_path text default null
)
returns table (
  team_id text,
  name text,
  tag text,
  game_id text,
  description text,
  logo_path text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid;
  v_profile_id text;
  v_name text;
  v_tag text;
  v_description text;
begin
  v_auth_user_id := auth.uid();
  if v_auth_user_id is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if p_team_id is null or p_team_id !~ '^team_[0-9a-f]{32}$' then
    raise exception 'A team id in the expected format is required'
      using errcode = '22023';
  end if;

  v_name := pg_catalog.btrim(coalesce(p_name, ''));
  v_tag := nullif(pg_catalog.btrim(coalesce(p_tag, '')), '');
  v_description := coalesce(p_description, '');

  if pg_catalog.char_length(v_name) not between 1 and 80 then
    raise exception 'Team name must contain 1 to 80 characters'
      using errcode = '22023';
  end if;
  if v_tag is not null and pg_catalog.char_length(v_tag) > 16 then
    raise exception 'Team tag must not exceed 16 characters'
      using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_description) > 2000 then
    raise exception 'Team description must not exceed 2000 characters'
      using errcode = '22023';
  end if;
  if p_logo_path is not null and (
    pg_catalog.char_length(p_logo_path) > 500
    or pg_catalog.split_part(p_logo_path, '/', 1) <> 'team'
    or pg_catalog.split_part(p_logo_path, '/', 2) <> p_team_id
    or pg_catalog.split_part(p_logo_path, '/', 3) = ''
    or p_logo_path ~ '(^|/)\.{1,2}(/|$)'
    or p_logo_path ~ '//'
  ) then
    raise exception 'Team logo path must be inside this team folder'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.games as game
    where game.id = p_game_id
      and game.is_active
  ) then
    raise exception 'An active game is required'
      using errcode = '22023';
  end if;

  select profile.profile_id
    into v_profile_id
  from public.ensure_my_profile() as profile;

  insert into public.teams (
    id, university_id, game_id, name, tag, description, logo_path,
    visibility, status, created_by
  )
  values (
    p_team_id, null, p_game_id, v_name, v_tag, v_description, p_logo_path,
    'private', 'draft', v_auth_user_id
  );

  insert into public.team_memberships (
    team_id, profile_id, role, roster_status, status, invited_by, joined_at
  )
  values (
    p_team_id, v_profile_id, 'captain', 'starter', 'active', null,
    pg_catalog.now()
  );

  return query
  select team.id, team.name, team.tag, team.game_id, team.description, team.logo_path
  from public.teams as team
  where team.id = p_team_id;
end;
$function$;

create function public.update_player_team(
  p_team_id text,
  p_name text,
  p_game_id text,
  p_tag text default null,
  p_description text default '',
  p_logo_path text default null
)
returns table (
  team_id text,
  name text,
  tag text,
  game_id text,
  description text,
  logo_path text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_name text;
  v_tag text;
  v_description text;
begin
  if auth.uid() is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if not public.is_team_captain(p_team_id)
    and not public.can_manage_team(p_team_id) then
    raise exception 'Team captain or authorized manager required'
      using errcode = '42501';
  end if;

  v_name := pg_catalog.btrim(coalesce(p_name, ''));
  v_tag := nullif(pg_catalog.btrim(coalesce(p_tag, '')), '');
  v_description := coalesce(p_description, '');

  if pg_catalog.char_length(v_name) not between 1 and 80 then
    raise exception 'Team name must contain 1 to 80 characters'
      using errcode = '22023';
  end if;
  if v_tag is not null and pg_catalog.char_length(v_tag) > 16 then
    raise exception 'Team tag must not exceed 16 characters'
      using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_description) > 2000 then
    raise exception 'Team description must not exceed 2000 characters'
      using errcode = '22023';
  end if;
  if p_logo_path is not null and (
    pg_catalog.char_length(p_logo_path) > 500
    or pg_catalog.split_part(p_logo_path, '/', 1) <> 'team'
    or pg_catalog.split_part(p_logo_path, '/', 2) <> p_team_id
    or pg_catalog.split_part(p_logo_path, '/', 3) = ''
    or p_logo_path ~ '(^|/)\.{1,2}(/|$)'
    or p_logo_path ~ '//'
  ) then
    raise exception 'Team logo path must be inside this team folder'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.games as game
    where game.id = p_game_id
      and game.is_active
  ) then
    raise exception 'An active game is required'
      using errcode = '22023';
  end if;

  update public.teams as team
  set name = v_name,
      tag = v_tag,
      game_id = p_game_id,
      description = v_description,
      logo_path = p_logo_path,
      updated_at = pg_catalog.now()
  where team.id = p_team_id
  returning team.id, team.name, team.tag, team.game_id, team.description, team.logo_path
    into team_id, name, tag, game_id, description, logo_path;

  if not found then
    raise exception 'Team could not be updated'
      using errcode = 'P0001';
  end if;

  return next;
end;
$function$;

create function public.list_my_team_memberships()
returns table (
  team_id text,
  team_name text,
  tag text,
  game_id text,
  game_name text,
  description text,
  logo_path text,
  visibility text,
  team_status text,
  membership_role text,
  roster_status text,
  membership_status text,
  requested_at timestamptz,
  joined_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    team.id,
    team.name,
    team.tag,
    team.game_id,
    game.name,
    team.description,
    team.logo_path,
    team.visibility,
    team.status,
    membership.role,
    membership.roster_status,
    membership.status,
    membership.requested_at,
    membership.joined_at
  from public.profiles as profile
  join public.team_memberships as membership
    on membership.profile_id = profile.id
  join public.teams as team
    on team.id = membership.team_id
  join public.games as game
    on game.id = team.game_id
  where profile.auth_user_id = auth.uid()
    and profile.status = 'active'
    and profile.deleted_at is null
    and membership.status in ('active', 'invited')
  order by membership.requested_at desc, team.id;
$function$;

create function public.search_players_by_code(p_player_code text)
returns table (
  player_code text,
  username text,
  nickname text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if p_player_code is null
    or pg_catalog.upper(pg_catalog.btrim(p_player_code)) !~ '^CA-[A-Z0-9]{6}$' then
    return;
  end if;

  return query
  select registry.player_code, profile.username, profile.nickname
  from public.player_code_registry as registry
  join public.profiles as profile
    on profile.id = registry.profile_id
  where registry.player_code = pg_catalog.upper(pg_catalog.btrim(p_player_code))
    and profile.auth_user_id is not null
    and profile.status = 'active'
    and profile.is_public
    and profile.deleted_at is null;
end;
$function$;

create function public.invite_player_to_team(
  p_team_id text,
  p_player_code text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid;
  v_target_profile_id text;
  v_target_auth_user_id uuid;
  v_team_name text;
  v_saved_team_id text;
  v_notification_id text;
  v_player_code text;
begin
  v_auth_user_id := auth.uid();
  if v_auth_user_id is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if not public.is_team_captain(p_team_id)
    and not public.can_manage_team(p_team_id) then
    raise exception 'Team captain or authorized manager required'
      using errcode = '42501';
  end if;

  perform public.ensure_my_profile();

  v_player_code := pg_catalog.upper(pg_catalog.btrim(coalesce(p_player_code, '')));
  if v_player_code !~ '^CA-[A-Z0-9]{6}$' then
    raise exception 'Player could not be found or invited'
      using errcode = 'P0001';
  end if;

  select profile.id, profile.auth_user_id
    into v_target_profile_id, v_target_auth_user_id
  from public.player_code_registry as registry
  join public.profiles as profile
    on profile.id = registry.profile_id
  where registry.player_code = v_player_code
    and profile.auth_user_id is not null
    and profile.status = 'active'
    and profile.is_public
    and profile.deleted_at is null;

  if not found then
    raise exception 'Player could not be found or invited'
      using errcode = 'P0001';
  end if;

  if v_target_auth_user_id = v_auth_user_id then
    raise exception 'You cannot invite yourself'
      using errcode = 'P0001';
  end if;

  select team.name
    into v_team_name
  from public.teams as team
  where team.id = p_team_id
    and team.archived_at is null
    and team.status <> 'archived';

  if not found then
    raise exception 'Team is not available for invitations'
      using errcode = 'P0001';
  end if;

  -- Add a bidirectional block check here when the block relationship is introduced.
  insert into public.team_memberships as existing (
    team_id, profile_id, role, roster_status, status, invited_by,
    requested_at, joined_at
  )
  values (
    p_team_id, v_target_profile_id, 'member', 'starter', 'invited',
    v_auth_user_id, pg_catalog.now(), null
  )
  on conflict (team_id, profile_id) do update
  set role = 'member',
      roster_status = 'starter',
      status = 'invited',
      invited_by = v_auth_user_id,
      requested_at = pg_catalog.now(),
      joined_at = null
  where existing.role = 'member'
    and existing.status in ('rejected', 'left', 'removed')
  returning existing.team_id into v_saved_team_id;

  if v_saved_team_id is null then
    raise exception 'Player is already a member or has a pending invitation'
      using errcode = 'P0001';
  end if;

  v_notification_id := 'notification_' ||
    pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');

  insert into public.notifications (
    id, user_id, type, title, body, payload
  )
  values (
    v_notification_id,
    v_target_auth_user_id,
    'team_invitation',
    'Takım daveti',
    v_team_name || ' takımına davet edildiniz.',
    pg_catalog.jsonb_build_object('team_id', p_team_id)
  );
end;
$function$;

create function public._respond_to_team_invitation(
  p_team_id text,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid;
  v_profile_id text;
begin
  v_auth_user_id := auth.uid();
  if v_auth_user_id is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if p_new_status not in ('active', 'rejected') then
    raise exception 'Invalid invitation response'
      using errcode = '22023';
  end if;

  select profile.id
    into v_profile_id
  from public.profiles as profile
  where profile.auth_user_id = v_auth_user_id
    and profile.status = 'active'
    and profile.deleted_at is null;

  if not found then
    raise exception 'An active player profile is required'
      using errcode = 'P0001';
  end if;

  update public.team_memberships as membership
  set status = p_new_status,
      joined_at = case
        when p_new_status = 'active' then pg_catalog.now()
        else null
      end,
      updated_at = pg_catalog.now()
  where membership.team_id = p_team_id
    and membership.profile_id = v_profile_id
    and membership.role = 'member'
    and membership.status = 'invited';

  if not found then
    raise exception 'No pending invitation is available for this team'
      using errcode = 'P0001';
  end if;
end;
$function$;

create function public.accept_team_invitation(p_team_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform public._respond_to_team_invitation(p_team_id, 'active');
end;
$function$;

create function public.reject_team_invitation(p_team_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform public._respond_to_team_invitation(p_team_id, 'rejected');
end;
$function$;

create function public.list_team_members(p_team_id text)
returns table (
  player_code text,
  username text,
  nickname text,
  role text,
  roster_status text,
  joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if not public.is_team_captain(p_team_id)
    and not public.is_active_team_member(p_team_id)
    and not public.can_manage_team(p_team_id) then
    raise exception 'Active team membership or authorized management required'
      using errcode = '42501';
  end if;

  return query
  select
    registry.player_code,
    case when profile.is_public then profile.username else null end,
    case when profile.is_public then profile.nickname else null end,
    membership.role,
    membership.roster_status,
    membership.joined_at
  from public.team_memberships as membership
  join public.profiles as profile
    on profile.id = membership.profile_id
  join public.player_code_registry as registry
    on registry.profile_id = profile.id
  where membership.team_id = p_team_id
    and membership.status = 'active'
    and profile.status = 'active'
    and profile.deleted_at is null
  order by
    case when membership.role = 'captain' then 0 else 1 end,
    registry.player_code;
end;
$function$;

create function public.remove_team_member(
  p_team_id text,
  p_player_code text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_profile_id text;
begin
  if auth.uid() is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if not public.is_team_captain(p_team_id)
    and not public.can_manage_team(p_team_id) then
    raise exception 'Team captain or authorized manager required'
      using errcode = '42501';
  end if;

  select profile.id
    into v_profile_id
  from public.player_code_registry as registry
  join public.profiles as profile
    on profile.id = registry.profile_id
  where registry.player_code = pg_catalog.upper(pg_catalog.btrim(p_player_code))
    and profile.status = 'active'
    and profile.deleted_at is null;

  if not found then
    raise exception 'Team member could not be found'
      using errcode = 'P0001';
  end if;

  update public.team_memberships as membership
  set status = 'removed',
      updated_at = pg_catalog.now()
  where membership.team_id = p_team_id
    and membership.profile_id = v_profile_id
    and membership.role = 'member'
    and membership.status in ('active', 'invited');

  if not found then
    raise exception 'Only an invited or active member can be removed'
      using errcode = 'P0001';
  end if;

  delete from public.notifications as notification
  using public.profiles as profile
  where profile.id = v_profile_id
    and notification.user_id = profile.auth_user_id
    and notification.type = 'team_invitation'
    and notification.payload ->> 'team_id' = p_team_id;
end;
$function$;

create function public.transfer_team_captain(
  p_team_id text,
  p_player_code text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_new_captain_profile_id text;
begin
  if auth.uid() is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  if not public.is_team_captain(p_team_id)
    and not public.can_manage_team(p_team_id) then
    raise exception 'Team captain or authorized manager required'
      using errcode = '42501';
  end if;

  select profile.id
    into v_new_captain_profile_id
  from public.player_code_registry as registry
  join public.profiles as profile
    on profile.id = registry.profile_id
  join public.team_memberships as membership
    on membership.profile_id = profile.id
  where registry.player_code = pg_catalog.upper(pg_catalog.btrim(p_player_code))
    and membership.team_id = p_team_id
    and membership.role = 'member'
    and membership.status = 'active'
    and profile.status = 'active'
    and profile.deleted_at is null
  for update of membership;

  if not found then
    raise exception 'The new captain must be an active team member'
      using errcode = 'P0001';
  end if;

  update public.team_memberships as membership
  set role = 'member',
      updated_at = pg_catalog.now()
  where membership.team_id = p_team_id
    and membership.role = 'captain'
    and membership.status = 'active';

  if not found then
    raise exception 'The team has no active captain'
      using errcode = 'P0001';
  end if;

  update public.team_memberships as membership
  set role = 'captain',
      updated_at = pg_catalog.now()
  where membership.team_id = p_team_id
    and membership.profile_id = v_new_captain_profile_id
    and membership.role = 'member'
    and membership.status = 'active';

  if not found then
    raise exception 'Captain transfer could not be completed'
      using errcode = 'P0001';
  end if;
end;
$function$;

revoke all on function public.ensure_my_profile() from public, anon, authenticated;
revoke all on function public.create_player_team(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.update_player_team(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.list_my_team_memberships() from public, anon, authenticated;
revoke all on function public.search_players_by_code(text) from public, anon, authenticated;
revoke all on function public.invite_player_to_team(text, text) from public, anon, authenticated;
revoke all on function public._respond_to_team_invitation(text, text) from public, anon, authenticated;
revoke all on function public.accept_team_invitation(text) from public, anon, authenticated;
revoke all on function public.reject_team_invitation(text) from public, anon, authenticated;
revoke all on function public.list_team_members(text) from public, anon, authenticated;
revoke all on function public.remove_team_member(text, text) from public, anon, authenticated;
revoke all on function public.transfer_team_captain(text, text) from public, anon, authenticated;

grant execute on function public.ensure_my_profile() to authenticated;
grant execute on function public.create_player_team(text, text, text, text, text, text) to authenticated;
grant execute on function public.update_player_team(text, text, text, text, text, text) to authenticated;
grant execute on function public.list_my_team_memberships() to authenticated;
grant execute on function public.search_players_by_code(text) to authenticated;
grant execute on function public.invite_player_to_team(text, text) to authenticated;
grant execute on function public.accept_team_invitation(text) to authenticated;
grant execute on function public.reject_team_invitation(text) to authenticated;
grant execute on function public.list_team_members(text) to authenticated;
grant execute on function public.remove_team_member(text, text) to authenticated;
grant execute on function public.transfer_team_captain(text, text) to authenticated;

commit;
