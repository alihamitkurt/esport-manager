import { describe, expect, it } from 'vitest';
import {
  addGame,
  addParticipantsToTournament,
  assignPlayerToTeam,
  createTeamInTournament,
  createTournament,
  setTeamCaptain,
  upsertMatchInTournament,
  upsertPlayer,
} from './domain';
import { createEmptyDatabase } from './storage';
import {
  createDatabaseResetUndoAction,
  createGameUndoAction,
  createMatchUndoAction,
  createParticipantUndoAction,
  createPlayerUndoAction,
  createRosterRemovalUndoAction,
  createTeamUndoAction,
  createTournamentUndoAction,
  UndoMembership,
} from './undo';

describe('undo deleted record restoration', () => {
  it('restores a player and game without overwriting records added after deletion', () => {
    let db = createEmptyDatabase();
    const gameResult = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = gameResult.db;
    const playerResult = upsertPlayer(db, {
      nickname: 'Ayaz',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    });
    db = playerResult.db;
    const gameAction = createGameUndoAction(gameResult.game, 0);
    const playerAction = createPlayerUndoAction(playerResult.player, 0);
    db = { ...db, games: [], players: [] };
    const otherGame = addGame(db, { name: 'CS2', ranks: [], roles: [] });
    db = otherGame.db;
    const otherPlayer = upsertPlayer(db, {
      nickname: 'Başka Oyuncu',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    });
    db = otherPlayer.db;

    db = gameAction.restore(db).db;
    db = playerAction.restore(db).db;
    expect(db.games.map((game) => game.name)).toEqual(['Valorant', 'CS2']);
    expect(db.players.map((player) => player.nickname)).toEqual(['Ayaz', 'Başka Oyuncu']);
    expect(playerAction.restore(db).restored).toBe(false);
  });

  it('restores the complete tournament snapshot and its child records', () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const players = ['Bir', 'İki'].map((nickname) => {
      const result = upsertPlayer(db, {
        nickname,
        status: 'active',
        gameProfiles: [],
        customFields: [],
      });
      db = result.db;
      return result.player;
    });
    const created = createTournament(db, {
      name: 'Turnuva',
      gameId: game.game.id,
      date: '2026-12-04',
      status: 'ongoing',
    });
    db = addParticipantsToTournament(created.db, created.tournament.id, players.map((p) => p.id));
    const teamResult = createTeamInTournament(db, created.tournament.id, 'Takım');
    db = assignPlayerToTeam(teamResult.db, created.tournament.id, teamResult.team.id, players[0].id, 'starter');
    db = setTeamCaptain(db, created.tournament.id, teamResult.team.id, players[0].id);
    const opponent = createTeamInTournament(db, created.tournament.id, 'Rakip');
    db = opponent.db;
    db = upsertMatchInTournament(db, created.tournament.id, {
      teamAId: teamResult.team.id,
      teamBId: opponent.team.id,
      status: 'scheduled',
    });
    const snapshot = db.tournaments[0];
    const action = createTournamentUndoAction(snapshot, 0);
    const remaining = { ...db, tournaments: [] };
    const other = createTournament(remaining, {
      name: 'Başka Turnuva',
      gameId: game.game.id,
      date: '2026-12-05',
      status: 'planned',
    });

    const restored = action.restore(other.db);
    const recovered = restored.db.tournaments.find((item) => item.id === snapshot.id)!;
    expect(restored.restored).toBe(true);
    expect(recovered.participants).toHaveLength(2);
    expect(recovered.teams[0].starters).toEqual([players[0].id]);
    expect(recovered.teams[0].captainPlayerId).toBe(players[0].id);
    expect(recovered.matches).toHaveLength(1);
    expect(restored.db.tournaments.some((item) => item.name === 'Başka Turnuva')).toBe(true);
  });

  it('restores deleted teams, participant roster placement, captaincy and matches by merging', () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const player = upsertPlayer(db, {
      nickname: 'Kaptan',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    });
    db = player.db;
    const tournamentResult = createTournament(db, {
      name: 'Turnuva',
      gameId: game.game.id,
      date: '2026-12-04',
      status: 'ongoing',
    });
    db = addParticipantsToTournament(tournamentResult.db, tournamentResult.tournament.id, [player.player.id]);
    const teamResult = createTeamInTournament(db, tournamentResult.tournament.id, 'Takım');
    db = assignPlayerToTeam(teamResult.db, tournamentResult.tournament.id, teamResult.team.id, player.player.id, 'starter');
    db = setTeamCaptain(db, tournamentResult.tournament.id, teamResult.team.id, player.player.id);
    const tournament = db.tournaments[0];
    const team = tournament.teams[0];
    const teamAction = createTeamUndoAction(tournament.id, team, 0);
    const membership: UndoMembership = {
      teamId: team.id,
      role: 'starter',
      index: 0,
      wasCaptain: true,
    };
    const participantAction = createParticipantUndoAction(
      tournament.id,
      tournament.participants[0],
      0,
      [membership]
    );

    db = {
      ...db,
      tournaments: db.tournaments.map((item) => ({
        ...item,
        participants: [],
        teams: [],
      })),
    };
    db = teamAction.restore(db).db;
    const withParticipant = participantAction.restore(db);
    const recoveredTournament = withParticipant.db.tournaments[0];
    expect(withParticipant.restored).toBe(true);
    expect(recoveredTournament.participants).toHaveLength(1);
    expect(recoveredTournament.teams[0].starters).toEqual([player.player.id]);
    expect(recoveredTournament.teams[0].captainPlayerId).toBe(player.player.id);
  });

  it('restores removed roster members and deleted matches to the current tournament', () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const player = upsertPlayer(db, {
      nickname: 'Yedek',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    });
    db = player.db;
    const tournamentResult = createTournament(db, {
      name: 'Turnuva',
      gameId: game.game.id,
      date: '2026-12-04',
      status: 'ongoing',
    });
    db = addParticipantsToTournament(tournamentResult.db, tournamentResult.tournament.id, [player.player.id]);
    const teamResult = createTeamInTournament(db, tournamentResult.tournament.id, 'Takım');
    db = assignPlayerToTeam(teamResult.db, tournamentResult.tournament.id, teamResult.team.id, player.player.id, 'substitute');
    const secondTeamResult = createTeamInTournament(db, tournamentResult.tournament.id, 'Diğer Takım');
    db = secondTeamResult.db;
    const tournament = db.tournaments[0];
    const team = tournament.teams[0];
    const rosterAction = createRosterRemovalUndoAction(
      tournament.id,
      team.id,
      player.player.id,
      player.player.nickname,
      'substitute',
      0,
      false
    );
    const matchResult = upsertMatchInTournament(db, tournament.id, {
      teamAId: team.id,
      teamBId: tournament.teams[1].id,
      status: 'scheduled',
    });
    db = matchResult;
    const match = db.tournaments[0].matches[0];
    const matchAction = createMatchUndoAction(tournament.id, match, 0);
    db = {
      ...db,
      tournaments: db.tournaments.map((item) => ({
        ...item,
        matches: [],
        teams: item.teams.map((current) => ({ ...current, substitutes: [] })),
      })),
    };
    db = rosterAction.restore(db).db;
    db = matchAction.restore(db).db;
    expect(db.tournaments[0].teams[0].substitutes).toEqual([player.player.id]);
    expect(db.tournaments[0].matches).toHaveLength(1);
  });

  it('restores reset data and settings while preserving records added afterward', () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = {
      ...game.db,
      settings: { ...game.db.settings, clubName: 'Özgün Kulüp', themeId: 'altin' },
    };
    const action = createDatabaseResetUndoAction(db);
    const afterReset = addGame(createEmptyDatabase(), { name: 'Yeni Oyun', ranks: [], roles: [] });
    const restored = action.restore(afterReset.db);

    expect(restored.restored).toBe(true);
    expect(restored.db.games.map((item) => item.name)).toEqual(['Yeni Oyun', 'Valorant']);
    expect(restored.db.settings.clubName).toBe('Özgün Kulüp');
    expect(restored.db.settings.themeId).toBe('altin');

    const modifiedAfterReset = {
      ...afterReset.db,
      settings: { ...afterReset.db.settings, clubName: 'Yeni Kulüp' },
    };
    expect(action.restore(modifiedAfterReset).db.settings.clubName).toBe('Yeni Kulüp');
  });
});
