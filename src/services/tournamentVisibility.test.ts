import { describe, expect, it } from 'vitest';
import { Tournament, TOURNAMENT_STATUSES } from '../types/esports';
import {
  isActiveTournament,
  isPublicTournamentDetail,
  isPublicTournamentInDiscovery,
  isPublicTournamentListItem,
} from './tournamentVisibility';

function tournament(
  status: Tournament['status'],
  visibility: Tournament['visibility'] = 'public'
): Pick<Tournament, 'status' | 'visibility'> {
  return { status, visibility };
}

describe('tournament visibility rules', () => {
  it('only includes public active statuses in discovery', () => {
    const discoveryStatuses = ['planned', 'registration_open', 'registration_closed', 'ongoing'];

    for (const status of TOURNAMENT_STATUSES) {
      expect(isPublicTournamentInDiscovery(tournament(status))).toBe(
        discoveryStatuses.includes(status)
      );
    }

    expect(isPublicTournamentInDiscovery(tournament('ongoing', 'private'))).toBe(false);
  });

  it('includes completed public tournaments in the list, but not cancelled or drafts', () => {
    for (const status of TOURNAMENT_STATUSES) {
      expect(isPublicTournamentListItem(tournament(status))).toBe(
        status !== 'draft' && status !== 'cancelled'
      );
    }

    expect(isPublicTournamentListItem(tournament('completed', 'private'))).toBe(false);
  });

  it('allows public cancelled details but hides drafts and private tournaments', () => {
    expect(isPublicTournamentDetail(tournament('cancelled'))).toBe(true);
    expect(isPublicTournamentDetail(tournament('draft'))).toBe(false);
    expect(isPublicTournamentDetail(tournament('ongoing', 'private'))).toBe(false);
  });

  it('counts planned and in-progress statuses as active, excluding drafts and terminal statuses', () => {
    for (const status of TOURNAMENT_STATUSES) {
      expect(isActiveTournament({ status })).toBe(
        ['planned', 'registration_open', 'registration_closed', 'ongoing'].includes(status)
      );
    }
  });
});
