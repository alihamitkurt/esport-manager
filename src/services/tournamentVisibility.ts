import { Tournament, TournamentStatus } from '../types/esports';

export const PUBLIC_DISCOVERY_TOURNAMENT_STATUSES: readonly TournamentStatus[] = [
  'planned',
  'registration_open',
  'registration_closed',
  'ongoing',
];

export const PUBLIC_LIST_TOURNAMENT_STATUSES: readonly TournamentStatus[] = [
  ...PUBLIC_DISCOVERY_TOURNAMENT_STATUSES,
  'completed',
];

const ACTIVE_TOURNAMENT_STATUSES: readonly TournamentStatus[] = [
  'planned',
  'registration_open',
  'registration_closed',
  'ongoing',
];

export function isPublicTournamentInDiscovery(
  tournament: Pick<Tournament, 'status' | 'visibility'>
): boolean {
  return (
    tournament.visibility === 'public' &&
    PUBLIC_DISCOVERY_TOURNAMENT_STATUSES.includes(tournament.status)
  );
}

export function isPublicTournamentListItem(
  tournament: Pick<Tournament, 'status' | 'visibility'>
): boolean {
  return (
    tournament.visibility === 'public' &&
    PUBLIC_LIST_TOURNAMENT_STATUSES.includes(tournament.status)
  );
}

export function isPublicTournamentDetail(
  tournament: Pick<Tournament, 'status' | 'visibility'>
): boolean {
  return tournament.visibility === 'public' && tournament.status !== 'draft';
}

export function isActiveTournament(tournament: Pick<Tournament, 'status'>): boolean {
  return ACTIVE_TOURNAMENT_STATUSES.includes(tournament.status);
}
