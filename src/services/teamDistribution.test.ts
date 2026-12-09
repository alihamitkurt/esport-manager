import { describe, expect, it } from 'vitest';
import {
  addGame,
  addParticipantsToTournament,
  assignPlayerToTeam,
  createTeamInTournament,
  createTournament,
  setTeamCaptain,
  updateTeamNotes,
  upsertPlayer,
  replaceTournamentTeamsWithDistribution,
} from './domain';
import { createEmptyDatabase } from './storage';
import {
  createNewRandomTeamDistribution,
  createRandomTeamDistribution,
  createSnakeDraftDistribution,
  getDraftScore,
} from './teamDistribution';
import { TournamentParticipant } from '../types/esports';

function createParticipants(count: number): TournamentParticipant[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `participant-${index}`,
    playerId: `player-${index}`,
    addedAt: '2026-01-01T00:00:00.000Z',
    playerSnapshot: {
      nickname: `Oyuncu ${index}`,
      customFields: [],
    },
  }));
}

describe('random tournament team distribution', () => {
  it('assigns every participant once and keeps team sizes balanced', () => {
    const participants = createParticipants(10);
    const teams = createRandomTeamDistribution(participants, {
      teamCount: 3,
      startersPerTeam: 3,
      substitutesPerTeam: 1,
    });

    const assigned = teams.flatMap((team) => [...team.starters, ...team.substitutes]);
    const sizes = teams.map((team) => team.starters.length + team.substitutes.length);

    expect(assigned).toHaveLength(participants.length);
    expect(new Set(assigned)).toEqual(new Set(participants.map((p) => p.playerId)));
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(teams.every((team) => team.starters.length <= 3 && team.substitutes.length <= 1)).toBe(true);
  });

  it('creates a different participant distribution on reroll when another arrangement is possible', () => {
    const participants = createParticipants(6);
    const options = { teamCount: 2, startersPerTeam: 2, substitutesPerTeam: 1 };
    const first = createRandomTeamDistribution(participants, options, () => 0);
    const rerolled = createNewRandomTeamDistribution(participants, options, first, () => 0);

    expect(rerolled.map(({ starters, substitutes }) => [starters, substitutes])).not.toEqual(
      first.map(({ starters, substitutes }) => [starters, substitutes])
    );
  });

  it('changes lineup order on reroll when a single team is the only possible team assignment', () => {
    const participants = createParticipants(3);
    const options = { teamCount: 1, startersPerTeam: 3, substitutesPerTeam: 0 };
    const first = createRandomTeamDistribution(participants, options, () => 0);
    const rerolled = createNewRandomTeamDistribution(participants, options, first, () => 0);

    expect(rerolled[0].starters).not.toEqual(first[0].starters);
    expect(new Set(rerolled[0].starters)).toEqual(new Set(first[0].starters));
  });

  it('rejects duplicate participants and insufficient configured capacity', () => {
    const participants = createParticipants(4);
    expect(() =>
      createRandomTeamDistribution(participants, {
        teamCount: 1,
        startersPerTeam: 2,
        substitutesPerTeam: 1,
      })
    ).toThrow('kapasitesini aşıyor');
    expect(() =>
      createRandomTeamDistribution([participants[0], participants[0]], {
        teamCount: 1,
        startersPerTeam: 2,
        substitutesPerTeam: 0,
      })
    ).toThrow('mükerrer oyuncu');
  });

  it('replaces team rosters only in the returned database and preserves compatible team details', () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const createdPlayers = ['A', 'B', 'C', 'D'].map((nickname) => {
      const result = upsertPlayer(db, {
        nickname,
        status: 'active',
        gameProfiles: [],
        customFields: [],
      });
      db = result.db;
      return result.player;
    });
    const tournamentResult = createTournament(db, {
      name: 'Kupa',
      gameId: game.game.id,
      date: '2026-12-04',
      status: 'ongoing',
    });
    db = addParticipantsToTournament(tournamentResult.db, tournamentResult.tournament.id, createdPlayers.map((p) => p.id));
    const firstTeam = createTeamInTournament(db, tournamentResult.tournament.id, 'Eski Takım');
    db = assignPlayerToTeam(firstTeam.db, tournamentResult.tournament.id, firstTeam.team.id, createdPlayers[0].id, 'starter');
    db = setTeamCaptain(db, tournamentResult.tournament.id, firstTeam.team.id, createdPlayers[0].id);
    db = updateTeamNotes(db, tournamentResult.tournament.id, firstTeam.team.id, 'Korunan not');

    const originalTeam = db.tournaments[0].teams[0];
    const next = replaceTournamentTeamsWithDistribution(db, tournamentResult.tournament.id, [
      { name: 'Yeni A', starters: [createdPlayers[0].id, createdPlayers[1].id], substitutes: [] },
      { name: 'Yeni B', starters: [createdPlayers[2].id, createdPlayers[3].id], substitutes: [] },
    ]);

    expect(db.tournaments[0].teams[0]).toEqual(originalTeam);
    expect(next.tournaments[0].teams[0].id).toBe(originalTeam.id);
    expect(next.tournaments[0].teams[0].notes).toBe('Korunan not');
    expect(next.tournaments[0].teams[0].captainPlayerId).toBe(createdPlayers[0].id);
    expect(next.tournaments[0].teams.flatMap((team) => team.starters)).toHaveLength(4);
  });
});

describe('snake draft tournament team distribution', () => {
  it('uses the game profile custom score and snakes picks to balance team scores', () => {
    const participants = createParticipants(6).map((participant, index) => ({
      ...participant,
      playerSnapshot: {
        ...participant.playerSnapshot,
        gameProfile: {
          gameId: 'game',
          gameName: 'Valorant',
          inGameName: participant.playerSnapshot.nickname,
          rank: '',
          customScore: String(100 - index * 10),
        },
      },
    }));
    const teams = createSnakeDraftDistribution(
      participants,
      { teamCount: 3, startersPerTeam: 2, substitutesPerTeam: 1 },
      0,
      () => 0
    );
    const scoreById = new Map(
      participants.map((participant) => [
        participant.playerId,
        Number(participant.playerSnapshot.gameProfile?.customScore),
      ])
    );
    const totals = teams.map((team) =>
      [...team.starters, ...team.substitutes].reduce(
        (total, playerId) => total + (scoreById.get(playerId) || 0),
        0
      )
    );

    expect(teams[0].starters).toEqual(['player-0', 'player-5']);
    expect(teams[1].starters).toEqual(['player-1', 'player-4']);
    expect(teams[2].starters).toEqual(['player-2', 'player-3']);
    expect(totals).toEqual([150, 150, 150]);
    expect(teams.flatMap((team) => [...team.starters, ...team.substitutes])).toHaveLength(6);
  });

  it('uses the configurable default for missing scores and randomizes tied-score order', () => {
    const participants = createParticipants(4).map((participant) => ({
      ...participant,
      playerSnapshot: {
        ...participant.playerSnapshot,
        gameProfile: {
          gameId: 'game',
          gameName: 'Valorant',
          inGameName: participant.playerSnapshot.nickname,
          rank: '',
          customScore: '',
        },
      },
    }));
    expect(getDraftScore(participants[0], 1000)).toBe(1000);

    const options = { teamCount: 2, startersPerTeam: 2, substitutesPerTeam: 0 };
    const forward = createSnakeDraftDistribution(participants, options, 1000, () => 0.999);
    const reversed = createSnakeDraftDistribution(participants, options, 1000, () => 0);
    expect(forward.map((team) => team.starters)).not.toEqual(
      reversed.map((team) => team.starters)
    );
    expect(reversed.flatMap((team) => team.starters)).toHaveLength(participants.length);
  });

  it('rejects invalid defaults and insufficient configured capacity', () => {
    const participants = createParticipants(5);
    expect(() =>
      createSnakeDraftDistribution(
        participants,
        { teamCount: 2, startersPerTeam: 2, substitutesPerTeam: 1 },
        Number.NaN
      )
    ).toThrow('Varsayılan puan');
    expect(() =>
      createSnakeDraftDistribution(
        participants,
        { teamCount: 2, startersPerTeam: 1, substitutesPerTeam: 1 },
        0
      )
    ).toThrow('kapasitesini aşıyor');
  });
});
