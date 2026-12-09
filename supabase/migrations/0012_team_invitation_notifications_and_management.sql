begin;

alter table public.team_memberships
  drop constraint if exists team_memberships_status_check;

alter table public.team_memberships
  add constraint team_memberships_status_check
  check (status in ('pending', 'invited', 'active', 'rejected', 'left', 'removed', 'cancelled'));

create or replace function public.invite_player_to_team(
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

  -- Block checks belong here when a block relationship is introduced.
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
    and existing.status in ('rejected', 'left', 'removed', 'cancelled')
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

create or replace function public._respond_to_team_invitation(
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
  v_inviter_auth_user_id uuid;
  v_notification_id text;
  v_notification_type text;
  v_notification_title text;
  v_notification_body text;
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
    and membership.status = 'invited'
  returning membership.invited_by into v_inviter_auth_user_id;

  if not found then
    raise exception 'No pending invitation is available for this team'
      using errcode = 'P0001';
  end if;

  if v_inviter_auth_user_id is null then
    raise exception 'The invitation sender is unavailable'
      using errcode = 'P0001';
  end if;

  if p_new_status = 'active' then
    v_notification_type := 'team_invitation_accepted';
    v_notification_title := 'Takım davetin kabul edildi';
    v_notification_body := 'Oyuncu, takım davetini kabul etti.';
  else
    v_notification_type := 'team_invitation_rejected';
    v_notification_title := 'Takım davetin reddedildi';
    v_notification_body := 'Oyuncu, takım davetini reddetti.';
  end if;

  v_notification_id := 'notification_' ||
    pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');

  insert into public.notifications (
    id, user_id, type, title, body, payload
  )
  values (
    v_notification_id,
    v_inviter_auth_user_id,
    v_notification_type,
    v_notification_title,
    v_notification_body,
    pg_catalog.jsonb_build_object('team_id', p_team_id)
  );
end;
$function$;

create or replace function public.list_pending_team_invitations(p_team_id text)
returns table (
  player_code text,
  username text,
  nickname text,
  avatar_url text,
  requested_at timestamptz,
  status text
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
    and not public.can_manage_team(p_team_id) then
    raise exception 'Team captain or authorized manager required'
      using errcode = '42501';
  end if;

  return query
  select
    registry.player_code,
    case
      when profile.is_public and profile.status = 'active' and profile.deleted_at is null
        then profile.username
      else null
    end,
    case
      when profile.is_public and profile.status = 'active' and profile.deleted_at is null
        then profile.nickname
      else null
    end,
    case
      when profile.is_public
        and profile.status = 'active'
        and profile.deleted_at is null
        and pg_catalog.char_length(profile.avatar_path) <= 2048
        and profile.avatar_path ~* '^https?://[^/?#@]+(/[^?#]*)?$'
        then profile.avatar_path
      else null
    end,
    membership.requested_at,
    membership.status
  from public.team_memberships as membership
  join public.player_code_registry as registry
    on registry.profile_id = membership.profile_id
  join public.profiles as profile
    on profile.id = membership.profile_id
  where membership.team_id = p_team_id
    and membership.role = 'member'
    and membership.status = 'invited'
  order by membership.requested_at desc, registry.player_code;
end;
$function$;

create or replace function public.cancel_team_invitation(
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
  v_player_code text;
  v_cancelled_team_id text;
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

  v_player_code := pg_catalog.upper(pg_catalog.btrim(coalesce(p_player_code, '')));
  if v_player_code !~ '^CA-[A-Z0-9]{6}$' then
    raise exception 'Only a pending invitation can be cancelled'
      using errcode = 'P0001';
  end if;

  update public.team_memberships as membership
  set status = 'cancelled',
      updated_at = pg_catalog.now()
  from public.player_code_registry as registry
  where membership.team_id = p_team_id
    and membership.profile_id = registry.profile_id
    and registry.player_code = v_player_code
    and membership.role = 'member'
    and membership.status = 'invited'
  returning membership.team_id into v_cancelled_team_id;

  if v_cancelled_team_id is null then
    raise exception 'Only a pending invitation can be cancelled'
      using errcode = 'P0001';
  end if;
end;
$function$;

create or replace function public.list_managed_team_memberships()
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
    'manager'::text,
    'starter'::text,
    'active'::text,
    team.created_at,
    null::timestamptz
  from public.teams as team
  join public.games as game
    on game.id = team.game_id
  where public.can_manage_team(team.id)
    and not public.is_active_team_member(team.id);
$function$;

revoke all on function public.invite_player_to_team(text, text) from public, anon, authenticated;
revoke all on function public._respond_to_team_invitation(text, text) from public, anon, authenticated;
revoke all on function public.accept_team_invitation(text) from public, anon, authenticated;
revoke all on function public.reject_team_invitation(text) from public, anon, authenticated;
revoke all on function public.list_pending_team_invitations(text) from public, anon, authenticated;
revoke all on function public.cancel_team_invitation(text, text) from public, anon, authenticated;
revoke all on function public.list_managed_team_memberships() from public, anon, authenticated;

grant execute on function public.invite_player_to_team(text, text) to authenticated;
grant execute on function public.accept_team_invitation(text) to authenticated;
grant execute on function public.reject_team_invitation(text) to authenticated;
grant execute on function public.list_pending_team_invitations(text) to authenticated;
grant execute on function public.cancel_team_invitation(text, text) to authenticated;
grant execute on function public.list_managed_team_memberships() to authenticated;

commit;
