# Supabase database setup

This directory contains the version-controlled database migrations for esport-manager.
Migrations 0001–0014 and 0016–0028 were applied to the connected Supabase project `opnxoophwpgfjvubllka` on 2026-12-09 and verified in its migration history. The owner-specific bootstrap operation `0015_bootstrap_project_owner_super_admin` was recorded separately in Supabase and is intentionally not committed: it granted the existing project owner the legacy `app_metadata.role = admin` claim and `platform_roles.super_admin`. No user identifier or secret is stored in this repository. The local Supabase test suite has not yet been run. Do not treat the repository's `schema.sql` as a migration runner; the ordered files in `migrations/` are the source of truth for new environments.

The connected Supabase project was inspected before deployment. The migrations created the schema and policies only; no game, university, team, tournament, or demo seed records were inserted. The separate owner bootstrap updated only the sole existing Auth account's server-managed `app_metadata.role` and added its `platform_roles.super_admin` row; no password, email, or profile data was changed.

## Important application compatibility note

`src/repositories/legacyWorkspaceRepository.ts` reads, creates, and upserts
`public.club_workspaces` for the legacy administrator workspace;
`src/context/EsportsContext.tsx` uses that repository while retaining its
existing workspace state and authorization behavior. Migration
`0001_club_workspaces_compatibility.sql` creates the exact table shape expected
by that code and retains the current `app_metadata.role = 'admin'` workspace
policy. It does not change `data` JSONB.

The `platform_roles` table is the authoritative source for platform-wide role
management. The React administration layout checks
`public.is_platform_super_admin()` before showing the administrator-management
navigation, and the `manage-admins` Edge Function independently verifies the
caller's `super_admin` row before granting or revoking roles. Platform Admin
grants also maintain the legacy server-managed `app_metadata.role = 'admin'`
claim because the existing organization workspace still uses that claim for
its access policy. Do not remove that compatibility claim until the workspace
authorization path is deliberately migrated. University Admin membership is
scoped to its selected university and does not grant global platform access.

The `manage-admins` Edge Function is deployed with JWT verification enabled.
It independently verifies the caller's `platform_roles.super_admin` row before
listing, granting, or revoking administrator access. Platform Admin grants
update both `platform_roles` and the legacy server-managed app metadata needed
by the existing workspace. University Admin grants affect only the selected
university membership. The function keeps the service-role key on the server
and refuses to revoke a Super Admin role.

The `manage-events` Edge Function is also deployed with JWT verification
enabled. It allows Platform Admin and Super Admin accounts to list, create,
update, and archive events. It validates event dates, capacity, visibility,
status, and registration URLs on the server, and writes an audit-log entry for
each successful mutation. Event management uses the existing `events` table;
no schema migration or demo event data is required.

The React application also continues to read the player account profile from
`auth.users.user_metadata.player_profile`; these migrations do not backfill or
redirect that flow. Normalized tables are not a drop-in replacement for the
current `EsportsDatabase` JSONB object. Application repository/service changes
and staged cutover are required before the new tables become the write source.

## Migration order

For future schema changes, review them against a fresh local Supabase
instance and confirm the target project has a backup before deployment. The
27 version-controlled migrations listed below are already applied to the connected target project. Each file is
transaction-wrapped; most schema objects are intentionally created without
`IF NOT EXISTS`, so unexpected pre-existing objects stop the migration.
Function definitions use `CREATE OR REPLACE` where specified. Do not run
`schema.sql` first: it creates overlapping legacy objects and is a reference
for the compatibility table, not a second setup script.

1. `0001_club_workspaces_compatibility.sql` creates the legacy workspace and
   keeps its current row-owner plus legacy admin-claim policies.
2. `0002_profiles_private_games_and_socials.sql` creates profiles, private
   profile data, games, game accounts, and social links.
3. `0003_universities_settings_and_platform_roles.sql` creates universities,
   one-to-one university settings, and the platform Super Admin role table.
4. `0004_university_memberships_teams_and_team_memberships.sql` creates
   multi-university memberships and teams with separate membership and roster
   roles.
5. `0005_tournaments_participants_matches_and_results.sql` creates tournament
   entries, current-team references with immutable entry snapshots, matches,
   match results, and external result history.
6. `0006_events_notifications_reports_audit_and_legacy_map.sql` creates events,
   event participation, notifications, reports, append-only audit logs, and
   migration ID mappings.
7. `0007_constraints_indexes_and_authorization_helpers.sql` adds the principal
   validation, composite references, indexes, role-scope helpers, timestamp
   triggers, team-captain transaction invariant, and match-winner invariant.
8. `0008_grants_and_rls_policies.sql` grants only the declared table/column
   permissions and installs row-level policies.
9. `0009_public_views_and_rpc.sql` adds allowlisted public profile,
   university, team, tournament, and event RPCs. Anonymous clients receive no
   direct SELECT grant on application tables.
10. `0010_storage_buckets_and_policies.sql` creates separate public-approved
    content and private-media buckets with scoped object policies.
11. `0011_player_team_backend.sql` adds permanently reserved player codes,
    idempotent profile provisioning, captain-owned player team operations,
    invitations/decisions, and private team-membership RPCs. It tightens
    direct team-membership writes and keeps notification creation server-side.
12. `0012_team_invitation_notifications_and_management.sql` notifies the
    invitation sender after a successful accept/reject, adds authorized
    pending-invitation details and atomic cancellation, and adds the
    `cancelled` membership status so a cancelled invitation can be re-sent.
13. `0013_public_tournament_visibility_and_membership_reads.sql` aligns public
    tournament detail visibility with the list RPC and removes direct client
    reads of team-membership rows; filtered team RPCs remain the read surface.
14. `0014_optimize_legacy_workspace_rls.sql` wraps Auth helper calls in scalar
    subqueries to avoid per-row re-evaluation in legacy workspace policies.
15. `0016_rename_storage_buckets_to_esport_manager.sql` renames both media buckets
    and their Storage policies to use the current project name. The migration
    refuses to run if either bucket contains objects.
16. `0017_index_foreign_key_columns.sql` adds indexes for the foreign-key
    columns identified by the Supabase performance advisor.
17. `0018_sync_account_profiles.sql` synchronizes the normalized account
    profile with the authenticated user's profile data.
18. `0019_profile_sync_uses_rls.sql` aligns profile synchronization with the
    row-level access model.
19. `0020_list_my_tournaments.sql` adds the authenticated user's tournament
    participation history.
20. `0021_normalize_club_workspace_records.sql` introduces normalized records
    for the legacy club workspace without deleting its existing JSON data.
21. `0022_player_friendships_and_requests.sql` adds player-code friend
    requests, acceptance, removal, and private friendship listing.
22. `0023_friend_presence_and_live_team_invites.sql` adds scoped realtime
    presence and live team invitation support.
23. `0024_move_friend_presence_authorizer_to_private_schema.sql` moves the
    presence authorization helper out of the exposed public schema.
24. `0025_fix_friend_presence_topic_profile_key_offset.sql` fixes profile
    identity parsing for presence topics.
25. `0026_fix_workspace_load_meta_reference.sql` fixes metadata lookup when
    loading the legacy workspace; it does not rewrite existing records.
26. `0027_add_platform_admin_role.sql` adds the separate Platform Admin role
    while preserving the Super Admin distinction.
27. `0028_enable_realtime_notifications.sql` adds the notifications table to
    the Supabase Realtime publication for user-scoped live updates.

`0011` does not install an Auth signup trigger. The authenticated application
must call `public.ensure_my_profile()` after it has a session; calling it again
after a transient failure returns the same active profile and player code.
Team creation calls the same function, so it also provisions a missing profile
on demand. No `user_metadata` or client-asserted role is used for authorization.
The RPC generates `player_<uuid>` profile IDs and creates the profile with a
non-identifying default nickname. Authenticated clients cannot insert or claim
profile rows directly. Team callers provide a `team_<32 lowercase hex>` ID;
the database validates its format and still enforces the primary-key collision
check.

The code registry intentionally stores no Auth UUID and has no profile FK.
Deleting an Auth account may cascade its profile, but its `CA-XXXXXX` remains
reserved and is never assigned again. Existing `team_memberships.profile_id`
uses `ON DELETE RESTRICT`; deleting an account that still has team memberships
is therefore blocked until a separately authorized membership-transfer or
removal workflow handles those rows. This migration does not bypass the
existing last-active-captain invariant.

Player-code search returns only active profiles with `is_public = true`, and
only the code, username, and nickname. The invite RPC resolves only public
profiles, rejects self-invites and existing/pending memberships, and inserts
the membership plus recipient notification in one transaction. The current
schema has no block relationship; when one is introduced, its two-way block
check must be added inside `invite_player_to_team` before membership or
notification writes. Direct clients cannot write teams, memberships, or
notifications. Team logo paths must remain under `team/<team-id>/`; create the
team first, upload through the existing scoped Storage policy, then save the
path through `update_player_team`.

The RPC surface added by this migration is:

- `ensure_my_profile()`
- `create_player_team(...)` and `update_player_team(...)`
- `list_my_team_memberships()` and `list_team_members(...)`
- `search_players_by_code(...)` and `invite_player_to_team(...)`
- `accept_team_invitation(...)` and `reject_team_invitation(...)`
- `remove_team_member(...)` and `transfer_team_captain(...)`

`0011` supplies database foundations only; it does not change Auth signup
screens or the legacy `club_workspaces` workspace. The player-team frontend
must use these RPCs only after the migration is applied and verified in a
disposable local Supabase project.

`0012` preserves the existing invitation RPC signatures. Its additional
functions are `list_pending_team_invitations(p_team_id text)`,
`cancel_team_invitation(p_team_id text, p_player_code text)`, and
`list_managed_team_memberships()`. The manager list returns team rows only for
teams authorized by `can_manage_team`; it does not fabricate a team membership.
Only a team captain or server-verified team manager can list/cancel invitations.
Acceptance and rejection notifications are inserted in the same transaction
as the guarded membership-state transition and target the original inviter's
Auth UUID from `team_memberships.invited_by`. Repeated or competing responses
cannot generate a second notification. Public profile fields in the outgoing
invitation list are null for private or inactive profiles; avatar output is
limited to a query-free HTTP(S) URL and never returns a storage path.

`seed.sql` is intentionally absent. There is no approved source for an initial
game catalog, and no demo universities, users, or sample competition records
should be inserted. A Super Admin can enter approved games after a secure role
bootstrap.

## Main relationships and invariants

- Auth user IDs use UUID and reference `auth.users(id)`. Domain IDs use text so
  existing prefixed IDs such as `player_<uuid>` and `tournament_<uuid>` remain
  valid.
- `profiles.auth_user_id` is nullable and unique. Legacy roster profiles are
  not linked to Auth accounts by name, email, or Discord. Profile ownership
  claims require a separately designed verified flow.
- University membership allows multiple active universities, but a partial
  unique index permits only one active `is_primary` membership per user. A
  CHECK prevents primary membership from being pending/inactive. Multiple
  University Admins per university are allowed. A user can unset their own
  active primary membership or leave; approving requests, assigning roles, and
  selecting a new primary membership remain trusted-backend operations.
- Team membership has separate `role` (`captain`/`member`) and
  `roster_status` (`starter`/`substitute`). A partial unique index prevents
  multiple active captains. Deferred constraint triggers require an active
  captain at transaction end. Team creation and captain transfer must therefore
  be performed atomically; the current UI does not yet call such an operation.
- Individual tournament entries have `profile_id` set and `team_id` null.
  Team entries reference the current `teams.id` and capture the application
  name, tag, game, and roster in `entry_snapshot`. Historical views must use
  that snapshot rather than current team fields.
- Match sides reference `(tournament_id, tournament_participants.id)`. Either
  side may be null for a bye/unassigned slot. The deferred result trigger checks
  at commit that any winner is exactly side A or B, and runs after changes to
  both match sides and match results. A transaction that temporarily changes a
  side and updates the result is evaluated using its final state.
- `external_tournament_results` keeps the legacy team identifier and a source
  snapshot; a participant FK is only set when the mapping is verified.
- `club_workspaces.data` is not transformed, cleared, or deleted.

## Roles, grants, and RLS

- Super Admin membership is stored only in `platform_roles`; no policy trusts
  `user_metadata`. Migration files do not create an initial Super Admin.
- University Admin scope comes from an active row in
  `university_memberships`; team-captain scope comes from an active captain row
  in `team_memberships`.
- Role assignment, university/team management operations, tournament
  administration, moderation, notifications, and audit writes must be exposed
  through trusted backend operations. Service-role credentials belong only in
  server-side/Edge Function secrets and must never be added to `VITE_*` values.
- Tournament and event registrations are intentionally not writable directly
  by browser clients. Trusted registration operations must lock/check capacity
  and generate the entry snapshot in the same transaction before inserting.
- Profile owners have limited profile-column update grants. `profile_private`
  has no anonymous grant. Reporters can submit reports but cannot assign,
  resolve, or delete them. Audit logs have no client insert/update/delete
  policy; a trigger rejects update/delete as defense in depth.
- University managers can read only their own scope. Cross-university writes
  are not granted to browser clients. Trusted mutation endpoints must validate
  the caller's JWT and organization/team scope before using service privileges.
- Membership helper functions are `SECURITY DEFINER`, use an empty fixed
  `search_path`, and fully qualify referenced relations. Their execute grants
  are limited to authenticated users. Review function ownership and the
  Supabase migration execution role before production deployment.
- PostgreSQL permissive policies combine with OR. Before applying to any
  non-empty project, inspect all existing `pg_policies`, grants, and object
  definitions. Do not assume a new restrictive policy overrides an older broad
  policy.

## Public RPC and privacy

Public RPCs return fixed allowlists rather than whole rows. `get_public_profile`
returns no row for a private/deleted profile; real name, primary university,
game accounts, and social links are individually gated. Game account and
social-link children also require their own `is_public` flag. No profile RPC
returns email, private notes, custom fields, or unrestricted metadata.

The profile RPC returns an avatar object path, not a signed URL. Profile
avatars belong in the private bucket, so a separate server-side signed-media
endpoint must verify current profile visibility before returning a short-lived
URL. That endpoint and the React integration are not part of these SQL files.
Do not make private avatar objects publicly readable to work around that
missing integration.

Public universities, teams, tournaments, and events are returned only when
their status/visibility permits publication. The RPCs deliberately return
limited details and counts, not private memberships, pending applications,
administrator fields, or arbitrary JSON snapshots.
University social-link JSON is reduced to `platform` and HTTP(S) `url` fields
by the public RPC; it is not directly selectable from the base table.
Team membership rows are not directly selectable by browser roles. Use the
authenticated, team-scoped membership and invitation RPCs, which apply the
appropriate visibility checks.

## Storage policy and upload paths

Buckets:

- `esport-manager-public`: public reads are inherently unrestricted after upload.
  Use only for artwork that is intentionally public (for example published
  university/team/competition artwork). Never upload profile avatars, draft
  media, or confidential files here.
- `esport-manager-private`: private avatars and draft media. Object reads require
  the owner or the relevant manager. Public profile image display requires the
  signed-media backend described above.

Both buckets accept JPEG, PNG, and WebP with a 5 MiB limit. Policies expect
paths beginning with `university/<id>/`, `team/<id>/`,
`tournament/<id>/`, or `event/<id>/`; private user files use
`user/<auth-user-uuid>/...`. Public-bucket team writes are limited to the team
captain or scoped manager; university, tournament, and event paths require the
corresponding manager. Public-bucket insert and replacement also require the
parent record to be public/published; authorized managers may still delete old
objects after unpublishing a record.

Bucket MIME/extension checks do not replace file-content inspection. A future
upload endpoint should validate file signatures, enforce quotas, avoid unsafe
SVG/HTML, and ensure the database record is published before copying/promoting
artwork to the public bucket. Public objects cannot be made private simply by
changing a profile or record visibility flag.

Storage tests must verify:

- Anonymous download succeeds only for deliberately uploaded public-bucket
  objects; private-bucket downloads fail without a signed URL.
- A user can upload/read/delete only their own private user folder.
- A user cannot read, replace, move, or delete another user's avatar.
- University Admin A cannot mutate University B's public or private folders.
- Team Captain A cannot mutate another team's files; a manager can only mutate
  the team/university scope they manage.
- Players cannot write university, tournament, or event media.
- Draft media is private; only approved public assets enter the public bucket.
- Unsupported extensions and files larger than the configured limit are
  rejected. Also test MIME spoofing at the future backend upload boundary.

## Local test requirements

[`config.toml`](./config.toml) configures a local-only Supabase project. It
enables the ordered migration directory, leaves schema dump paths empty, and
disables seed loading. No remote project reference, URL, or key is configured.
The SQL test files enable pgTAP in the local `extensions` schema before running
their assertions; `0012` tests invite response notifications, manager access,
privacy filtering, cancellation, and re-invitation.

Run the database tests only with the Supabase CLI and Docker Desktop installed
and Docker Desktop running. The local stack and pgTAP tests have not yet been run; run them before the
next schema change or production release.

From the repository root in PowerShell, after installing the prerequisites:

```powershell
supabase start
supabase db reset
supabase test db
supabase stop
```

`supabase db reset` applies the version-controlled migrations in
`supabase/migrations/` in filename order (0001–0014 and 0016–0028) to the local
database. The owner-specific 0015 bootstrap has no reusable SQL file and is
not applied to a fresh local database. `supabase test db` runs the pgTAP
files in `supabase/tests/`. These commands are documented for the next testing
stage and were not run as part of this environment preparation. Do not use
`supabase link` or `supabase db push` for this local test flow.

The root `npm test` command runs the frontend Vitest suite only; there is no
database-test npm script. See the [Supabase CLI setup
guide](https://supabase.com/docs/guides/local-development/cli/getting-started)
and [pgTAP documentation](https://supabase.com/docs/guides/database/extensions/pgtap)
for prerequisite installation and test details.

Add pgTAP or equivalent SQL tests for:

- Anon direct table SELECT denial and allowed public RPC results.
- Every profile visibility combination, including child `is_public` false.
- Rejection of non-HTTP(S) public links and filtering of unrecognized university
  social-link JSON fields.
- Cross-university reads/writes and user-metadata role spoofing denial.
- Primary membership uniqueness and inactive-primary CHECK.
- Primary membership self-unset/leave, multiple university admins, and
  prevention of self-promotion or self-approval.
- Team creation without a captain, second active captain, captain transfer,
  and last-captain removal at transaction commit.
- Team profile provisioning, player-code uniqueness and permanent reservation
  after account deletion. The new test file does not force a random collision;
  the bounded allocation retry is statically reviewed.
- invitation authorization, self/duplicate invite denial, accepted/rejected
  state transitions, multi-team membership, and recipient-only notification
  visibility.
- direct table-write denial for teams, memberships, profiles, and notifications;
  captain transfer and regular-member removal.
- Tournament entry type checks, current team FK, immutable snapshot behavior,
  browser registration denial, and same-tournament composite match references.
- Null match sides, valid/invalid winner updates from both trigger paths,
  and result insert/update in a single transaction.
- External-result same-tournament FK and preserved legacy ID/snapshot.
- Report target/type mismatch and all four target FKs.
- Audit append-only behavior and notification owner isolation.
- Storage path scoping, private object access, role scopes, size, and MIME.

The 27 version-controlled migration files were reviewed and applied to the
connected hosted project. No disposable local database, `supabase start`, or
pgTAP run has been completed. Signup and login were not tested end-to-end.

## Production rollout and rollback

Before production:

1. Confirm the target schema and every existing policy/grant; a blank `public`
   schema should still be independently verified by the operator.
2. Verify a restorable backup/PITR window and export Auth user UUIDs only through
   an approved secure process.
3. Apply and test migrations on a disposable local project, then staging.
4. Review the security-definer function owner, execute privileges, storage
   bucket policies, and old permissive policies.
5. Keep existing workspace admins' server-managed
   `app_metadata.role = 'admin'` claim while the old React workspace flow
   remains in use.
6. For a fresh environment, after an operator verifies an Auth UUID, bootstrap
   the first `platform_roles` Super Admin manually in the SQL Editor under
   change control. The connected project already has its owner bootstrap.
   Never insert a guessed UUID or create an Auth user for this purpose.
7. Deploy application repository/service changes and Edge Functions separately.
   Do not route normal users to the new tables until RLS and negative tests pass.

For rollback, disable the new application path/feature flag first. Do not drop
new tables or alter `club_workspaces.data`. These migrations contain DDL, RLS,
and bucket configuration only; they do not backfill or seed application data.
If the new model has accepted writes, preserve those rows and reconcile them
before any destructive rollback. Migration rollback is not equivalent to
restoring normalized writes into the legacy JSONB workspace.

## Legacy tournament publishing bridge

The existing admin tournament workspace remains the authoritative editor for its detailed legacy tournament model (participants, roster snapshots, bracket, fixtures, external results, and notes). Every successful admin workspace save now calls `sync_my_legacy_tournaments(jsonb)` to project tournament overview fields into `public.tournaments`, so the public tournament directory and detail RPCs read the same normalized records.

- `legacy_owner_id` scopes the projection to the platform administrator that owns the legacy workspace.
- `legacy_payload` retains the complete legacy tournament JSON for lossless compatibility; it is not included in public RPC responses and is not granted to browser roles.
- Public visibility is preserved only when the legacy record explicitly sets `visibility: "public"`; otherwise the normalized record remains private.
- Records removed from the legacy workspace are soft-archived, never hard-deleted. A later save can restore an archived record with the same ID.
- Existing normalized tournaments not created by this bridge are not overwritten. ID collisions are reported as skipped conflicts.
- The RPC requires an authenticated `admin` or `super_admin` platform role and is executable only by `authenticated`.

Migrations `0029` and `0030` add the projection columns and the guarded synchronization RPC.

## Normalized legacy tournament child records

Migration `0031` onward expands the legacy tournament bridge into relational child records. On every admin workspace save, `sync_my_legacy_tournaments(jsonb)` now synchronizes:

- Individual participant snapshots into `tournament_participants`.
- Tournament-specific team snapshots into `tournament_teams`, with roster members and captain flags in `tournament_team_members`. These snapshots do not overwrite global club teams.
- Fixtures into `matches` and scores into `match_results`.
- Elimination bracket rounds into `tournament_bracket_matches`, with their match and result records.
- External event placements into `external_tournament_results`.

Bridge-owned child records carry a legacy owner marker and are soft-archived when removed from the saved workspace or when their parent tournament is archived. Native normalized records are not overwritten. Snapshot-only legacy entries are explicitly distinguished by `legacy_managed`; public clients cannot directly read these private tables or the legacy payload. The synchronization RPC remains restricted to authenticated platform administrators.
