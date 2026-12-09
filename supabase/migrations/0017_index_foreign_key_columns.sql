begin;

-- Cover foreign-key lookups that are not already backed by a leading index.
-- These indexes improve parent deletes/updates and common join paths.
create index if not exists idx_events_created_by_fk
  on public.events (created_by);

create index if not exists idx_external_results_tournament_participant_fk
  on public.external_tournament_results (tournament_id, participant_id);

create index if not exists idx_match_results_confirmed_by_fk
  on public.match_results (confirmed_by);

create index if not exists idx_match_results_submitted_by_fk
  on public.match_results (submitted_by);

create index if not exists idx_matches_created_by_fk
  on public.matches (created_by);

create index if not exists idx_matches_tournament_participant_a_fk
  on public.matches (tournament_id, participant_a_id);

create index if not exists idx_matches_tournament_participant_b_fk
  on public.matches (tournament_id, participant_b_id);

create index if not exists idx_platform_roles_granted_by_fk
  on public.platform_roles (granted_by);

create index if not exists idx_reports_event_fk
  on public.reports (event_id);

create index if not exists idx_reports_profile_fk
  on public.reports (profile_id);

create index if not exists idx_reports_reporter_id_fk
  on public.reports (reporter_id);

create index if not exists idx_reports_team_fk
  on public.reports (team_id);

create index if not exists idx_reports_tournament_fk
  on public.reports (tournament_id);

create index if not exists idx_team_memberships_invited_by_fk
  on public.team_memberships (invited_by);

create index if not exists idx_teams_created_by_fk
  on public.teams (created_by);

create index if not exists idx_tournament_participants_decided_by_fk
  on public.tournament_participants (decided_by);

create index if not exists idx_tournament_participants_profile_fk
  on public.tournament_participants (profile_id);

create index if not exists idx_tournament_participants_team_fk
  on public.tournament_participants (team_id);

create index if not exists idx_tournaments_created_by_fk
  on public.tournaments (created_by);

create index if not exists idx_universities_created_by_fk
  on public.universities (created_by);

create index if not exists idx_university_memberships_decided_by_fk
  on public.university_memberships (decided_by);

create index if not exists idx_university_settings_updated_by_fk
  on public.university_settings (updated_by);

commit;
