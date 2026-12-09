create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(30);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-owner@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-player@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-outsider@example.invalid', '',
    pg_catalog.now(),
    '{"provider":"email","providers":["email"],"role":"super_admin"}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-deleted@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  ),
  (
    '55555555-5555-4555-8555-555555555555',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'team-manager@example.invalid', '',
    pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, pg_catalog.now(), pg_catalog.now()
  );

insert into public.games (id, name, is_active)
values ('team_backend_test_game', 'Team backend test game', true);
insert into public.platform_roles (user_id, role)
values ('55555555-5555-4555-8555-555555555555', 'super_admin');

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
  'test.team_owner_code',
  (select profile.player_code from public.ensure_my_profile() as profile),
  true
);

select extensions.like(
  pg_catalog.current_setting('test.team_owner_code'),
  'CA-______',
  'Profile provisioning assigns the CA code format'
);
select extensions.is(
  (select profile.player_code from public.ensure_my_profile() as profile),
  pg_catalog.current_setting('test.team_owner_code'),
  'Profile provisioning is idempotent'
);
select extensions.ok(
  exists (
    select 1
    from public.profiles as profile
    where profile.auth_user_id = auth.uid()
      and profile.status = 'active'
      and profile.deleted_at is null
  ),
  'Auth user is linked to an active domain profile'
);

select pg_catalog.set_config(
  'test.team_id',
  'team_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  true
);
select public.create_player_team(
  pg_catalog.current_setting('test.team_id'),
  'Northern Lights',
  'team_backend_test_game',
  'NL',
  'Test team description',
  null
);

select extensions.ok(
  exists (
    select 1
    from public.team_memberships as membership
    join public.profiles as profile on profile.id = membership.profile_id
    where membership.team_id = pg_catalog.current_setting('test.team_id')
      and profile.auth_user_id = auth.uid()
      and membership.role = 'captain'
      and membership.status = 'active'
  ),
  'Team creator is its active captain'
);
update public.profiles set is_public = true where auth_user_id = auth.uid();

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
  'test.team_player_code',
  (select profile.player_code from public.ensure_my_profile() as profile),
  true
);
update public.profiles set is_public = true where auth_user_id = auth.uid();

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
select pg_catalog.set_config(
  'test.outsider_code',
  (select profile.player_code from public.ensure_my_profile() as profile),
  true
);
select extensions.is(
  (select count(*) from public.search_players_by_code(
    pg_catalog.current_setting('test.outsider_code')
  )),
  0::bigint,
  'Private profiles are not returned by player-code search'
);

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
  (select count(*) from public.search_players_by_code(
    pg_catalog.current_setting('test.team_player_code')
  )),
  1::bigint,
  'Public profiles can be found using their exact player code'
);

select extensions.throws_ok(
  format(
    'select public.invite_player_to_team(%L, %L)',
    pg_catalog.current_setting('test.team_id'),
    pg_catalog.current_setting('test.team_owner_code')
  ),
  'P0001',
  null,
  'A player cannot invite themselves'
);
select extensions.throws_ok(
  format(
    'select public.invite_player_to_team(%L, %L)',
    pg_catalog.current_setting('test.team_id'),
    pg_catalog.current_setting('test.outsider_code')
  ),
  'P0001',
  null,
  'A private profile cannot be invited by code'
);

select public.invite_player_to_team(
  pg_catalog.current_setting('test.team_id'),
  pg_catalog.current_setting('test.team_player_code')
);

select extensions.throws_ok(
  format(
    'select public.invite_player_to_team(%L, %L)',
    pg_catalog.current_setting('test.team_id'),
    pg_catalog.current_setting('test.team_player_code')
  ),
  'P0001',
  null,
  'Duplicate invitation or active membership is rejected'
);

select extensions.is(
  (
    select membership.status
    from public.team_memberships as membership
    where membership.team_id = pg_catalog.current_setting('test.team_id')
      and membership.role = 'member'
      and membership.status = 'invited'
  ),
  'invited',
  'A successful invite creates an invited membership'
);

select extensions.is(
  (
    select count(*)
    from public.notifications as notification
    where notification.user_id = '22222222-2222-4222-8222-222222222222'
      and notification.type = 'team_invitation'
  ),
  0::bigint,
  'A different user cannot read the invitee notification'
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
select extensions.is(
  (
    select count(*)
    from public.notifications as notification
    where notification.type = 'team_invitation'
      and notification.payload ->> 'team_id' = pg_catalog.current_setting('test.team_id')
  ),
  1::bigint,
  'The notification is visible to its intended owner'
);
select extensions.is(
  (
    select notification.payload
    from public.notifications as notification
    where notification.type = 'team_invitation'
      and notification.payload ->> 'team_id' = pg_catalog.current_setting('test.team_id')
    limit 1
  ),
  pg_catalog.jsonb_build_object(
    'team_id',
    pg_catalog.current_setting('test.team_id')
  ),
  'Invitation notification payload contains only the team id'
);
select public.accept_team_invitation(pg_catalog.current_setting('test.team_id'));

select extensions.is(
  (
    select membership.status
    from public.team_memberships as membership
    join public.profiles as profile on profile.id = membership.profile_id
    where membership.team_id = pg_catalog.current_setting('test.team_id')
      and profile.auth_user_id = auth.uid()
  ),
  'active',
  'Accepting an invitation activates the membership'
);

select pg_catalog.set_config(
  'test.second_team_id',
  'team_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  true
);
select public.create_player_team(
  pg_catalog.current_setting('test.second_team_id'),
  'Second team',
  'team_backend_test_game'
);
select public.invite_player_to_team(
  pg_catalog.current_setting('test.second_team_id'),
  pg_catalog.current_setting('test.team_owner_code')
);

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
select public.accept_team_invitation(pg_catalog.current_setting('test.second_team_id'));
select extensions.is(
  (
    select count(*)
    from public.list_my_team_memberships() as membership
    where membership.membership_status = 'active'
  ),
  2::bigint,
  'A player can be active in multiple teams'
);

select public.transfer_team_captain(
  pg_catalog.current_setting('test.team_id'),
  pg_catalog.current_setting('test.team_player_code')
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
select extensions.ok(
  exists (
    select 1
    from public.team_memberships as membership
    join public.profiles as profile on profile.id = membership.profile_id
    where membership.team_id = pg_catalog.current_setting('test.team_id')
      and profile.auth_user_id = auth.uid()
      and membership.role = 'captain'
      and membership.status = 'active'
  ),
  'Captain transfer promotes an active member'
);
select extensions.is(
  (
    select count(*)
    from public.list_team_members(pg_catalog.current_setting('test.team_id'))
  ),
  2::bigint,
  'An active team member can read the roster'
);
select public.remove_team_member(
  pg_catalog.current_setting('test.team_id'),
  pg_catalog.current_setting('test.team_owner_code')
);
select extensions.is(
  (
    select membership.status
    from public.team_memberships as membership
    where membership.team_id = pg_catalog.current_setting('test.team_id')
      and membership.role = 'member'
      and membership.status = 'removed'
  ),
  'removed',
  'A captain can remove a regular member'
);
select extensions.throws_ok(
  format(
    'select public.remove_team_member(%L, %L)',
    pg_catalog.current_setting('test.team_id'),
    pg_catalog.current_setting('test.team_player_code')
  ),
  'P0001',
  null,
  'A captain cannot remove themselves instead of transferring captaincy'
);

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
  'test.third_team_id',
  'team_cccccccccccccccccccccccccccccccc',
  true
);
select public.create_player_team(
  pg_catalog.current_setting('test.third_team_id'),
  'Third team',
  'team_backend_test_game'
);
select public.invite_player_to_team(
  pg_catalog.current_setting('test.third_team_id'),
  pg_catalog.current_setting('test.team_player_code')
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
select public.reject_team_invitation(pg_catalog.current_setting('test.third_team_id'));
select extensions.is(
  (
    select membership.status
    from public.team_memberships as membership
    join public.profiles as profile on profile.id = membership.profile_id
    where membership.team_id = pg_catalog.current_setting('test.third_team_id')
      and profile.auth_user_id = auth.uid()
  ),
  'rejected',
  'Rejecting an invitation records the rejected state'
);
select extensions.throws_ok(
  format(
    'select public.accept_team_invitation(%L)',
    pg_catalog.current_setting('test.third_team_id')
  ),
  'P0001',
  null,
  'A rejected invitation cannot be accepted later'
);

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '33333333-3333-4333-8333-333333333333',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated","app_metadata":{"role":"super_admin"}}',
  true
);
select extensions.throws_ok(
  format(
    'select public.invite_player_to_team(%L, %L)',
    pg_catalog.current_setting('test.team_id'),
    pg_catalog.current_setting('test.team_player_code')
  ),
  '42501',
  null,
  'A non-captain cannot invite players, even with forged Auth metadata'
);
select extensions.throws_ok(
  'insert into public.profiles (id, auth_user_id, nickname) ' ||
    'values (''forged_profile'', auth.uid(), ''Forged profile'')',
  '42501',
  null,
  'Authenticated clients cannot create or claim domain profiles directly'
);
select extensions.throws_ok(
  'insert into public.teams (id, game_id, name) ' ||
    'values (''team_dddddddddddddddddddddddddddddddd'', ' ||
    '''team_backend_test_game'', ''Direct write'')',
  '42501',
  null,
  'Authenticated clients cannot insert teams directly'
);
select extensions.throws_ok(
  format(
    'update public.team_memberships set status = %L where team_id = %L',
    'active',
    pg_catalog.current_setting('test.team_id')
  ),
  '42501',
  null,
  'Authenticated clients cannot change membership status directly'
);
select extensions.throws_ok(
  format(
    'insert into public.team_memberships (team_id, profile_id, role, roster_status, status) ' ||
      'values (%L, %L, %L, %L, %L)',
    pg_catalog.current_setting('test.team_id'),
    'forged_profile',
    'captain',
    'starter',
    'active'
  ),
  '42501',
  null,
  'Authenticated clients cannot insert memberships directly'
);
select extensions.throws_ok(
  'insert into public.notifications (id, user_id, type, title) ' ||
    'values (''forged_notification'', ' ||
    '''11111111-1111-4111-8111-111111111111'', ''team_invitation'', ''Forged'')',
  '42501',
  null,
  'Authenticated clients cannot insert notifications directly'
);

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
  'test.manager_team_id',
  'team_eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
  true
);
select public.create_player_team(
  pg_catalog.current_setting('test.manager_team_id'),
  'Managed team',
  'team_backend_test_game'
);

select pg_catalog.set_config(
  'request.jwt.claim.sub',
  '55555555-5555-4555-8555-555555555555',
  true
);
select pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}',
  true
);
select public.invite_player_to_team(
  pg_catalog.current_setting('test.manager_team_id'),
  pg_catalog.current_setting('test.team_player_code')
);
select extensions.is(
  (
    select count(*)
    from public.team_memberships as membership
    where membership.team_id = pg_catalog.current_setting('test.manager_team_id')
      and membership.status = 'invited'
  ),
  1::bigint,
  'Database-assigned Super Admin can manage a team without metadata claims'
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
select pg_catalog.set_config(
  'test.deleted_player_code',
  (select profile.player_code from public.ensure_my_profile() as profile),
  true
);

reset role;
delete from auth.users
where id = '44444444-4444-4444-8444-444444444444';
select extensions.is(
  (
    select count(*)
    from public.player_code_registry as registry
    where registry.player_code = pg_catalog.current_setting('test.deleted_player_code')
  ),
  1::bigint,
  'A deleted account code remains reserved'
);
select extensions.throws_ok(
  format(
    'insert into public.player_code_registry (profile_id, player_code) values (%L, %L)',
    'reserved_code_reuse_attempt',
    pg_catalog.current_setting('test.deleted_player_code')
  ),
  '23505',
  null,
  'A previously issued player code cannot be assigned to another profile'
);

select * from extensions.finish();
rollback;
