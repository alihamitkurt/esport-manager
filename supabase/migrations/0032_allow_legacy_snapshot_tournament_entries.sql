begin;
alter table public.tournament_participants
  drop constraint if exists tournament_participants_entry_reference_check;
alter table public.tournament_participants
  add constraint tournament_participants_entry_reference_check
  check (
    (entry_type='individual' and profile_id is not null and team_id is null)
    or (entry_type='team' and team_id is not null and profile_id is null)
    or (legacy_managed and profile_id is null and team_id is null)
  );
commit;