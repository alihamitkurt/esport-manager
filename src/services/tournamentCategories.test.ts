import { beforeEach, describe, expect, it } from 'vitest';
import {
  addGame,
  createRandomBracketPairings,
  createSingleEliminationBracket,
  createTournament,
  updateExternalTournamentResult,
  updateExternalTournamentTeam,
  updateTournamentBracketScore,
} from './domain';
import { createEmptyDatabase, LocalStorageAdapter, normalizeDatabase } from './storage';

describe('internal and external tournament data', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('advances BYE winners and match winners through the bracket', () => {
    const bracketRounds = createSingleEliminationBracket(
      ['alpha', 'bravo', 'charlie'],
      [['alpha', 'bravo'], ['charlie', null]],
      'Bo3'
    );
    const semifinal = bracketRounds.find((match) => match.roundIndex === 0 && match.team1Id === 'alpha')!;
    const final = bracketRounds.find((match) => match.roundIndex === 1)!;

    expect(bracketRounds.find((match) => match.roundIndex === 0 && match.team1Id === 'charlie'))
      .toMatchObject({ status: 'completed', winnerId: 'charlie' });
    expect(final.status).toBe('pending');

    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const created = createTournament(db, {
      name: 'Kulüp Kupası',
      gameId: game.game.id,
      date: '2026-12-07',
      status: 'ongoing',
    });
    db = {
      ...created.db,
      tournaments: created.db.tournaments.map((tournament) =>
        tournament.id === created.tournament.id ? { ...tournament, bracketRounds } : tournament
      ),
    };

    db = updateTournamentBracketScore(db, created.tournament.id, semifinal.matchId, 2, 1);
    const updatedFinal = db.tournaments[0].bracketRounds.find((match) => match.roundIndex === 1)!;
    expect(updatedFinal).toMatchObject({
      team1Id: 'alpha',
      team2Id: 'charlie',
      status: 'pending',
    });

    db = updateTournamentBracketScore(db, created.tournament.id, updatedFinal.matchId, 0, 3);
    expect(db.tournaments[0].bracketRounds.find((match) => match.roundIndex === 1))
      .toMatchObject({ winnerId: 'charlie', status: 'completed' });
  });

  it('rejects duplicate manual pairings and tied elimination scores', () => {
    expect(() =>
      createSingleEliminationBracket(
        ['alpha', 'bravo'],
        [['alpha', 'alpha']],
        'Bo1'
      )
    ).toThrow('Her takım yalnızca bir eşleşmede yer almalıdır.');

    const bracket = createSingleEliminationBracket(
      ['alpha', 'bravo'],
      [['alpha', 'bravo']],
      'Bo1'
    );
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    const created = createTournament(game.db, {
      name: 'Kupa',
      gameId: game.game.id,
      date: '2026-12-07',
      status: 'ongoing',
    });
    db = {
      ...created.db,
      tournaments: created.db.tournaments.map((tournament) =>
        tournament.id === created.tournament.id ? { ...tournament, bracketRounds: bracket } : tournament
      ),
    };
    expect(() =>
      updateTournamentBracketScore(db, created.tournament.id, bracket[0].matchId, 1, 1)
    ).toThrow('Eleme maçında beraberlik olamaz.');
  });

  it('randomly pairs every team once and allocates an automatic BYE when needed', () => {
    const pairings = createRandomBracketPairings(
      ['alpha', 'bravo', 'charlie'],
      () => 0
    );
    const selected = pairings.flat().filter((teamId): teamId is string => Boolean(teamId));
    expect(pairings).toHaveLength(2);
    expect(new Set(selected)).toEqual(new Set(['alpha', 'bravo', 'charlie']));
    expect(pairings.flat().filter((teamId) => teamId === null)).toHaveLength(1);
  });

  it('saves external team placements to storage and migrates legacy tournaments', () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    db.clubTeams = [{
      id: 'club-team-1',
      name: 'Night Shift',
      gameId: game.game.id,
      captainId: 'captain',
      playerIds: ['captain'],
      substituteIds: [],
      createdAt: '2026-12-07T00:00:00.000Z',
      updatedAt: '2026-12-07T00:00:00.000Z',
    }];
    const created = createTournament(db, {
      name: 'ÜNİDES',
      category: 'external',
      organizer: 'ÜNİDES',
      gameId: game.game.id,
      date: '2026-12-07',
      status: 'planned',
    });
    db = updateExternalTournamentTeam(created.db, created.tournament.id, 'club-team-1', true);
    db = updateExternalTournamentResult(db, created.tournament.id, 'club-team-1', {
      placement: '🏆 Şampiyon (1.)',
      notes: 'Finali 2-0 kazandık.',
    });

    const adapter = new LocalStorageAdapter('external-tournament-test');
    adapter.save(db);
    expect(adapter.load().tournaments[0].externalResults[0]).toMatchObject({
      teamId: 'club-team-1',
      placement: '🏆 Şampiyon (1.)',
      notes: 'Finali 2-0 kazandık.',
    });

    const legacy = normalizeDatabase({
      ...db,
      tournaments: db.tournaments.map(({ category: _category, bracketRounds: _bracket, externalResults: _results, ...tournament }) => tournament),
    });
    expect(legacy.tournaments[0]).toMatchObject({
      category: 'internal',
      bracketRounds: [],
      externalResults: [],
      name: 'ÜNİDES',
    });
    expect(legacy.tournaments).toHaveLength(1);
  });
});
