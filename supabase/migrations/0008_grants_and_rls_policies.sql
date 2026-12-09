begin;

revoke all on table
  public.profiles,
  public.profile_private,
  public.games,
  public.profile_game_accounts,
  public.profile_social_links,
  public.universities,
  public.university_settings,
  public.platform_roles,
  public.university_memberships,
  public.teams,
  public.team_memberships,
  public.tournaments,
  public.tournament_participants,
  public.matches,
  public.match_results,
  public.external_tournament_results,
  public.events,
  public.event_participants,
  public.notifications,
  public.reports,
  public.audit_logs,
  public.legacy_id_map
from public, anon, authenticated;

grant select on public.profiles to authenticated;
grant insert (id, auth_user_id, username, nickname, avatar_path, bio,
  is_public, show_real_name, show_university, show_game_accounts, show_social_links)
  on public.profiles to authenticated;
grant update (username, nickname, avatar_path, bio, is_public,
  show_real_name, show_university, show_game_accounts, show_social_links)
  on public.profiles to authenticated;

grant select, insert, update on public.profile_private to authenticated;
grant select, insert, update, delete on public.profile_game_accounts to authenticated;
grant select, insert, update, delete on public.profile_social_links to authenticated;
grant select (id, name, short_name, ranks, roles, score_label, rating_label, banner_path, is_active)
  on public.games to authenticated;
grant select (id, name, slug, logo_path, cover_path, city, description, website,
  status, created_at, updated_at)
  on public.universities to authenticated;
grant select (university_id, slogan, theme_id, default_win_points,
  default_draw_points, default_loss_points)
  on public.university_settings to authenticated;
grant select on public.platform_roles to authenticated;
grant select, insert (university_id, user_id, role, status, is_primary)
  on public.university_memberships to authenticated;
grant update (status, is_primary) on public.university_memberships to authenticated;
grant select (id, university_id, game_id, name, tag, description, logo_path,
  visibility, status, created_at, updated_at)
  on public.teams to authenticated;
grant select, update (status) on public.team_memberships to authenticated;
grant select (id, scope, university_id, game_id, name, description, banner_path,
  starts_at, ends_at, registration_deadline, participation_mode, max_entries,
  eligibility, prize, rules, visibility, status, source_kind, organizer,
  created_at, updated_at)
  on public.tournaments to authenticated;
grant select on public.tournament_participants to authenticated;
grant update (status) on public.tournament_participants to authenticated;
grant select (id, tournament_id, round_index, round_label, match_order,
  participant_a_id, participant_b_id, scheduled_at, status, best_of,
  created_at, updated_at)
  on public.matches to authenticated;
grant select (match_id, score_a, score_b, winner_participant_id,
  result_status, confirmed_at, updated_at)
  on public.match_results to authenticated;
grant select (id, tournament_id, participant_id, team_name_snapshot,
  placement, created_at)
  on public.external_tournament_results to authenticated;
grant select (id, university_id, title, description, image_path, starts_at,
  ends_at, location, capacity, registration_url, visibility, status,
  created_at, updated_at)
  on public.events to authenticated;
grant select on public.event_participants to authenticated;
grant update (status) on public.event_participants to authenticated;
grant select, update (read_at), delete on public.notifications to authenticated;
grant select, insert (id, reporter_id, target_type, profile_id, team_id,
  tournament_id, event_id, category, description)
  on public.reports to authenticated;
grant select on public.audit_logs to authenticated;

create policy profiles_select_own
  on public.profiles for select to authenticated
  using (auth_user_id = (select auth.uid()));
create policy profiles_insert_own
  on public.profiles for insert to authenticated
  with check (auth_user_id = (select auth.uid()));
create policy profiles_update_own
  on public.profiles for update to authenticated
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));

create policy profile_private_select_own
  on public.profile_private for select to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_private_insert_own
  on public.profile_private for insert to authenticated
  with check (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_private_update_own
  on public.profile_private for update to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));

create policy games_select_active_or_admin
  on public.games for select to authenticated
  using (is_active or public.is_super_admin());

create policy profile_game_accounts_select_owner
  on public.profile_game_accounts for select to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_game_accounts_insert_owner
  on public.profile_game_accounts for insert to authenticated
  with check (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_game_accounts_update_owner
  on public.profile_game_accounts for update to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_game_accounts_delete_owner
  on public.profile_game_accounts for delete to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));

create policy profile_social_links_select_owner
  on public.profile_social_links for select to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_social_links_insert_owner
  on public.profile_social_links for insert to authenticated
  with check (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_social_links_update_owner
  on public.profile_social_links for update to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));
create policy profile_social_links_delete_owner
  on public.profile_social_links for delete to authenticated
  using (exists (
    select 1 from public.profiles as profile
    where profile.id = profile_id
      and profile.auth_user_id = (select auth.uid())
  ));

create policy universities_select_published_or_managed
  on public.universities for select to authenticated
  using (
    status = 'published'
    or public.is_super_admin()
    or public.is_university_admin(id)
  );
create policy university_settings_select_published_or_managed
  on public.university_settings for select to authenticated
  using (
    exists (
      select 1 from public.universities as university
      where university.id = university_id and university.status = 'published'
    )
    or public.is_super_admin()
    or public.is_university_admin(university_id)
  );
create policy platform_roles_select_super_admin
  on public.platform_roles for select to authenticated
  using (public.is_super_admin());

create policy university_memberships_select_scoped
  on public.university_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_super_admin()
    or public.is_university_admin(university_id)
  );
create policy university_memberships_insert_self_request
  on public.university_memberships for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and role = 'member'
    and status = 'pending'
    and not is_primary
    and exists (
      select 1 from public.universities as university
      where university.id = university_id and university.status = 'published'
    )
  );
create policy university_memberships_leave_own
  on public.university_memberships for update to authenticated
  using (
    user_id = (select auth.uid())
    and status = 'active'
  )
  with check (
    user_id = (select auth.uid())
    and (
      (status = 'left' and not is_primary)
      or (status = 'active' and not is_primary)
    )
  );

create policy teams_select_scoped
  on public.teams for select to authenticated
  using (
    (visibility = 'public' and status = 'published' and archived_at is null)
    or public.is_super_admin()
    or public.can_manage_team(id)
    or public.is_team_captain(id)
    or public.is_active_team_member(id)
  );
create policy team_memberships_select_scoped
  on public.team_memberships for select to authenticated
  using (
    exists (
      select 1 from public.profiles as profile
      where profile.id = profile_id
        and profile.auth_user_id = (select auth.uid())
    )
    or public.is_super_admin()
    or public.is_team_captain(team_id)
    or public.can_manage_team(team_id)
    or public.is_active_team_member(team_id)
  );
create policy team_memberships_self_transition
  on public.team_memberships for update to authenticated
  using (
    role = 'member'
    and status in ('invited', 'active')
    and exists (
      select 1 from public.profiles as profile
      where profile.id = profile_id
        and profile.auth_user_id = (select auth.uid())
    )
  )
  with check (
    role = 'member'
    and exists (
      select 1 from public.profiles as profile
      where profile.id = profile_id
        and profile.auth_user_id = (select auth.uid())
        and (
          team_memberships.status = 'left'
          or (
            team_memberships.status = 'active'
            and profile.status = 'active'
            and profile.deleted_at is null
          )
        )
    )
  );

create policy tournaments_select_scoped
  on public.tournaments for select to authenticated
  using (
    (
      visibility = 'public'
      and status <> 'draft'
      and status <> 'cancelled'
      and archived_at is null
    )
    or public.can_manage_tournament(id)
  );
create policy tournament_participants_select_scoped
  on public.tournament_participants for select to authenticated
  using (
    public.can_manage_tournament(tournament_id)
    or (
      entry_type = 'individual'
      and exists (
        select 1 from public.profiles as profile
        where profile.id = profile_id
          and profile.auth_user_id = (select auth.uid())
      )
    )
    or (entry_type = 'team' and public.is_team_captain(team_id))
  );
create policy tournament_participants_withdraw_own
  on public.tournament_participants for update to authenticated
  using (
    entry_type = 'individual'
    and status in ('pending', 'approved')
    and exists (
      select 1 from public.profiles as profile
      where profile.id = profile_id
        and profile.auth_user_id = (select auth.uid())
    )
  )
  with check (status = 'withdrawn');

create policy matches_select_public_or_managed
  on public.matches for select to authenticated
  using (
    public.can_manage_tournament(tournament_id)
    or exists (
      select 1 from public.tournaments as tournament
      where tournament.id = tournament_id
        and tournament.visibility = 'public'
        and tournament.status <> 'draft'
        and tournament.status <> 'cancelled'
        and tournament.archived_at is null
    )
  );
create policy match_results_select_public_or_managed
  on public.match_results for select to authenticated
  using (
    exists (
      select 1 from public.matches as match
      where match.id = match_id
        and (
          public.can_manage_tournament(match.tournament_id)
          or exists (
            select 1 from public.tournaments as tournament
            where tournament.id = match.tournament_id
              and tournament.visibility = 'public'
              and tournament.status <> 'draft'
              and tournament.status <> 'cancelled'
              and tournament.archived_at is null
          )
        )
    )
  );
create policy external_results_select_public_or_managed
  on public.external_tournament_results for select to authenticated
  using (
    public.can_manage_tournament(tournament_id)
    or exists (
      select 1 from public.tournaments as tournament
      where tournament.id = tournament_id
        and tournament.visibility = 'public'
        and tournament.status <> 'draft'
        and tournament.status <> 'cancelled'
        and tournament.archived_at is null
    )
  );

create policy events_select_public_or_managed
  on public.events for select to authenticated
  using (
    (visibility = 'public' and status = 'published' and archived_at is null)
    or public.can_manage_event(id)
  );
create policy event_participants_select_scoped
  on public.event_participants for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.can_manage_event(event_id)
  );
create policy event_participants_cancel_self
  on public.event_participants for update to authenticated
  using (user_id = (select auth.uid()) and status = 'registered')
  with check (user_id = (select auth.uid()) and status = 'cancelled');

create policy notifications_select_own
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update_read_state
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy notifications_delete_own
  on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

create policy reports_select_scoped
  on public.reports for select to authenticated
  using (
    reporter_id = (select auth.uid())
    or public.is_super_admin()
    or public.can_moderate_report(target_type, profile_id, team_id, tournament_id, event_id)
  );
create policy reports_insert_self
  on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and assignee_id is null
  );

create policy audit_logs_select_scoped
  on public.audit_logs for select to authenticated
  using (
    public.is_super_admin()
    or (
      university_id is not null
      and public.is_university_admin(university_id)
    )
  );

commit;
