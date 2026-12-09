-- Ensure platform-level administrators can moderate all reports as well as scoped university moderators.
drop policy if exists reports_select_scoped on public.reports;
create policy reports_select_scoped on public.reports
for select to authenticated
using (
  reporter_id = (select auth.uid())
  or is_super_admin()
  or is_platform_super_admin()
  or can_moderate_report(target_type, profile_id, team_id, tournament_id, event_id)
);

drop policy if exists reports_update_moderator on public.reports;
create policy reports_update_moderator on public.reports
for update to authenticated
using (
  is_super_admin()
  or is_platform_super_admin()
  or can_moderate_report(target_type, profile_id, team_id, tournament_id, event_id)
)
with check (
  is_super_admin()
  or is_platform_super_admin()
  or can_moderate_report(target_type, profile_id, team_id, tournament_id, event_id)
);
