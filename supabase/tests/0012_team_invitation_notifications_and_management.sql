create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(14);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-owner-0012@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-player-0012@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-outsider-0012@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-manager-0012@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  );

insert into public.games (id, name, is_active)
values ('team_backend_test_game_0012', 'Team backend test game 0012', true);
insert into public.platform_roles (user_id, role)
values ('44444444-4444-4444-8444-444444444444', 'super_admin');

set local role authenticated;
select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select pg_catalog.set_config(
  'test.owner_code',
  (select profile.player_code from public.ensure_my_profile() as profile),
  true
);
select pg_catalog.set_config('test.accept_team', 'team_12121212121212121212121212121212', true);
select public.create_player_team(
  pg_catalog.current_setting('test.accept_team'),
  'Accept notification test',
  'team_backend_test_game_0012'
);

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select pg_catalog.set_config(
  'test.player_code',
  (select profile.player_code from public.ensure_my_profile() as profile),
  true
);
update public.profiles
set username = 'public_invitee_0012',
    nickname = 'Public invitee',
    is_public = true
where auth_user_id = auth.uid();

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select public.invite_player_to_team(
  pg_catalog.current_setting('test.accept_team'),
  pg_catalog.current_setting('test.player_code')
);

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select public.accept_team_invitation(pg_catalog.current_setting('test.accept_team'));

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select extensions.is(
  (
    select count(*)
    from public.notifications as notification
    where notification.user_id = auth.uid()
      and notification.type = 'team_invitation_accepted'
      and notification.payload = pg_catalog.jsonb_build_object(
        'team_id', pg_catalog.current_setting('test.accept_team')
      )
  ),
  1::bigint,
  'An accepted invite creates one minimal notification for its sender'
);
select extensions.throws_ok(
  format(
    'select public.accept_team_invitation(%L)',
    pg_catalog.current_setting('test.accept_team')
  ),
  'P0001',
  null,
  'A response cannot be processed twice'
);
select extensions.is(
  (
    select count(*)
    from public.notifications as notification
    where notification.user_id = auth.uid()
      and notification.type = 'team_invitation_accepted'
  ),
  1::bigint,
  'A repeated response does not create another notification'
);

select pg_catalog.set_config('test.reject_team', 'team_23232323232323232323232323232323', true);
select public.create_player_team(
  pg_catalog.current_setting('test.reject_team'),
  'Reject notification test',
  'team_backend_test_game_0012'
);
select public.invite_player_to_team(
  pg_catalog.current_setting('test.reject_team'),
  pg_catalog.current_setting('test.player_code')
);
select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select public.reject_team_invitation(pg_catalog.current_setting('test.reject_team'));
select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select extensions.is(
  (
    select count(*)
    from public.notifications as notification
    where notification.user_id = auth.uid()
      and notification.type = 'team_invitation_rejected'
      and notification.payload ->> 'team_id' = pg_catalog.current_setting('test.reject_team')
  ),
  1::bigint,
  'A rejected invite notifies the original sender'
);
select extensions.throws_ok(
  format(
    'select public.cancel_team_invitation(%L, %L)',
    pg_catalog.current_setting('test.reject_team'),
    pg_catalog.current_setting('test.player_code')
  ),
  'P0001',
  null,
  'A rejected invitation cannot be cancelled'
);

select pg_catalog.set_config('test.pending_team', 'team_34343434343434343434343434343434', true);
select public.create_player_team(
  pg_catalog.current_setting('test.pending_team'),
  'Pending detail test',
  'team_backend_test_game_0012'
);
select public.invite_player_to_team(
  pg_catalog.current_setting('test.pending_team'),
  pg_catalog.current_setting('test.player_code')
);
select extensions.is(
  (
    select invitation.player_code || ':' || invitation.username || ':' ||
      invitation.nickname || ':' || invitation.status
    from public.list_pending_team_invitations(pg_catalog.current_setting('test.pending_team')) as invitation
  ),
  pg_catalog.current_setting('test.player_code') || ':public_invitee_0012:Public invitee:invited',
  'Authorized outgoing-invitation listing returns only the expected public profile fields'
);

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '33333333-3333-4333-8333-333333333333',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',
  true
);
select extensions.throws_ok(
  format(
    'select * from public.list_pending_team_invitations(%L)',
    pg_catalog.current_setting('test.pending_team')
  ),
  '42501',
  null,
  'A non-manager cannot read another team’s outgoing invitations'
);
select extensions.throws_ok(
  format(
    'select public.cancel_team_invitation(%L, %L)',
    pg_catalog.current_setting('test.pending_team'),
    pg_catalog.current_setting('test.player_code')
  ),
  '42501',
  null,
  'A non-manager cannot cancel another team’s invitation'
);

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '44444444-4444-4444-8444-444444444444',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',
  true
);
select extensions.ok(
  exists (
    select 1
    from public.list_managed_team_memberships() as managed
    where managed.team_id = pg_catalog.current_setting('test.pending_team')
      and managed.membership_role = 'manager'
  ),
  'An authorized manager can list teams in their management scope'
);
select extensions.is(
  (
    select count(*)
    from public.list_pending_team_invitations(
      pg_catalog.current_setting('test.pending_team')
    )
  ),
  1::bigint,
  'An authorized manager can read that team’s pending invitation details'
);

select public.cancel_team_invitation(
  pg_catalog.current_setting('test.pending_team'),
  pg_catalog.current_setting('test.player_code')
);
select extensions.is(
  (
    select membership.status
    from public.team_memberships as membership
    join public.profiles as profile
      on profile.id = membership.profile_id
    where membership.team_id = pg_catalog.current_setting('test.pending_team')
      and profile.auth_user_id = '22222222-2222-4222-8222-222222222222'
  ),
  'cancelled',
  'A team manager can cancel a pending invitation'
);
select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select extensions.throws_ok(
  format(
    'select public.accept_team_invitation(%L)',
    pg_catalog.current_setting('test.pending_team')
  ),
  'P0001',
  null,
  'A cancelled invitation cannot be accepted'
);
select public.invite_player_to_team(
  pg_catalog.current_setting('test.pending_team'),
  pg_catalog.current_setting('test.player_code')
);
select extensions.is(
  (
    select membership.status
    from public.team_memberships as membership
    join public.profiles as profile
      on profile.id = membership.profile_id
    where membership.team_id = pg_catalog.current_setting('test.pending_team')
      and profile.auth_user_id = '22222222-2222-4222-8222-222222222222'
  ),
  'invited',
  'A cancelled invitation can be re-sent'
);
select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
update public.profiles set is_public = false where auth_user_id = auth.uid();
select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select extensions.ok(
  exists (
    select 1
    from public.list_pending_team_invitations(
      pg_catalog.current_setting('test.pending_team')
    ) as invitation
    where invitation.player_code = pg_catalog.current_setting('test.player_code')
      and invitation.username is null
      and invitation.nickname is null
      and invitation.avatar_url is null
  ),
  'Private-profile fields are hidden from outgoing invitations'
);

select * from extensions.finish();
rollback;
