-- Moderators can review and resolve user reports without broadening report visibility.
grant update on public.reports to authenticated;
drop policy if exists reports_update_moderator on public.reports;
create policy reports_update_moderator on public.reports
for update to authenticated
using (
  is_super_admin()
  or can_moderate_report(target_type, profile_id, team_id, tournament_id, event_id)
)
with check (
  is_super_admin()
  or can_moderate_report(target_type, profile_id, team_id, tournament_id, event_id)
);
