import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPublicTournament } from './publicCommunityRepository';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { rpc: vi.fn() },
}));

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

describe('publicCommunityRepository tournament details', () => {
  beforeEach(() => vi.resetAllMocks());

  it('loads public tournament metadata and safe relational competition summaries', async () => {
    supabaseMock.rpc
      .mockResolvedValueOnce({
        data: [{
          tournament_id: 'cup-1',
          name: 'Campus Cup',
          description: 'Finals',
          banner_path: null,
          scope: 'platform',
          university_id: null,
          university_name: null,
          game_id: 'valorant',
          game_name: 'VALORANT',
          starts_at: '2026-12-20T10:00:00Z',
          ends_at: null,
          status: 'ongoing',
          participation_mode: 'team',
          max_entries: 16,
          approved_entry_count: 2,
          registration_deadline: null,
          rules: {},
          prize: {},
        }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          teams: [{ id: 'team-1', name: 'Bozok Esports', roster_count: 5 }],
          fixtures: [{
            id: 'match-1',
            round_label: 'Final',
            team_a_name: 'Bozok Esports',
            team_b_name: 'Opponent',
            scheduled_at: '2026-12-20T10:00:00Z',
            status: 'completed',
            score_a: 2,
            score_b: 1,
          }],
          bracket: [{
            match_id: 'bracket-1',
            round_index: 2,
            match_order: 0,
            team_a_name: 'Bozok Esports',
            team_b_name: 'Opponent',
            winner_team_name: 'Bozok Esports',
            best_of: 'Bo3',
            status: 'completed',
            score_a: 2,
            score_b: 1,
          }],
          external_results: [{ team_name: 'Bozok Esports', placement: '1.' }],
        },
        error: null,
      });

    const tournament = await getPublicTournament('cup-1');

    expect(tournament).toMatchObject({
      tournament_id: 'cup-1',
      competition: {
        teams: [{ id: 'team-1', name: 'Bozok Esports', roster_count: 5 }],
        fixtures: [{ id: 'match-1', score_a: 2, score_b: 1 }],
        bracket: [{ match_id: 'bracket-1', winner_team_name: 'Bozok Esports' }],
        external_results: [{ team_name: 'Bozok Esports', placement: '1.' }],
      },
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'get_public_tournament', {
      p_tournament_id: 'cup-1',
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'get_public_tournament_competition', {
      p_tournament_id: 'cup-1',
    });
  });

  it('returns null without requesting child data when the tournament is not public', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: [], error: null });
    await expect(getPublicTournament('private-cup')).resolves.toBeNull();
    expect(supabaseMock.rpc).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed competition responses', async () => {
    supabaseMock.rpc
      .mockResolvedValueOnce({
        data: [{
          tournament_id: 'cup-1', name: 'Cup', description: '', banner_path: null,
          scope: 'platform', university_id: null, university_name: null,
          game_id: 'valorant', game_name: 'VALORANT', starts_at: null, ends_at: null,
          status: 'planned', participation_mode: 'team', max_entries: null,
          approved_entry_count: 0, registration_deadline: null, rules: {}, prize: {},
        }],
        error: null,
      })
      .mockResolvedValueOnce({ data: { teams: 'invalid' }, error: null });

    await expect(getPublicTournament('cup-1')).rejects.toThrow('Turnuva teams listesi geçersiz.');
  });
});
