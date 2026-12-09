create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(5);

insert into public.games (id, name, is_active)
values ('team_backend_test_game_0013', 'Team backend test game 0013', true);

insert into public.tournaments (
  id, scope, game_id, name, participation_mode, visibility, status
)
values
  (
    'tournament_public_0013',
    'platform',
    'team_backend_test_game_0013',
    'Public tournament 0013',
    'team',
    'public',
    'registration_open'
  ),
  (
    'tournament_cancelled_0013',
    'platform',
    'team_backend_test_game_0013',
    'Cancelled tournament 0013',
    'team',
    'public',
    'cancelled'
  );

select extensions.ok(
  not pg_catalog.has_table_privilege(
    'authenticated',
    'public.team_memberships',
    'SELECT'
  ),
  'Authenticated clients cannot select team membership rows directly'
);
select extensions.ok(
  not pg_catalog.has_table_privilege(
    'anon',
    'public.team_memberships',
    'SELECT'
  ),
  'Anonymous clients cannot select team membership rows directly'
);

set local role authenticated;
select extensions.throws_ok(
  'select * from public.team_memberships',
  '42501',
  null,
  'Direct membership reads fail for authenticated clients'
);
reset role;

set local role anon;
select extensions.is(
  (select count(*) from public.get_public_tournament('tournament_public_0013')),
  1::bigint,
  'Public non-cancelled tournament details remain available'
);
select extensions.is(
  (select count(*) from public.get_public_tournament('tournament_cancelled_0013')),
  0::bigint,
  'Cancelled tournament details are hidden'
);
reset role;

select * from extensions.finish();

rollback;
