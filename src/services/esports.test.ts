import { describe, expect, it, beforeEach, vi } from 'vitest';
import {
  addGame,
  addParticipantsToTournament,
  assignPlayerToTeam,
  calculateStandings,
  cloneTournament,
  createClubTeam,
  createTeamInTournament,
  createTournament,
  deleteClubTeam,
  deleteGame,
  deletePlayerFromPool,
  deleteTeamFromTournament,
  getUnassignedParticipants,
  importClubTeamToTournament,
  removeParticipantFromTournament,
  removePlayerFromTeam,
  setTeamCaptain,
  updateTeamNotes,
  updateTournamentGeneralNotes,
  upsertMatchInTournament,
  upsertPlayer,
  updateGame,
  updateClubTeam,
} from './domain';
import {
  createBackupPayload,
  createEmptyDatabase,
  LocalStorageAdapter,
  parseAndValidateBackup,
  normalizeDatabase,
  STORAGE_KEY,
} from './storage';
import {
  exportTournamentTeamsCsv,
  formatAllTeamsDiscord,
  formatSingleTeamDiscord,
  formatTournamentFullText,
} from './exportService';
import { matchesSearch } from '../utils/search';

describe('Esports Manager Domain & Persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists and reloads database via LocalStorageAdapter', () => {
    const adapter = new LocalStorageAdapter(STORAGE_KEY);
    let db = adapter.load();
    expect(db.players).toHaveLength(0);

    const gRes = addGame(db, {
      name: 'Valorant',
      shortName: 'VAL',
      ranks: ['Elmas', 'Yücelik'],
      roles: ['Duelist', 'Controller'],
      scoreLabel: 'RR',
    });

    db = gRes.db;

    const pRes = upsertPlayer(db, {
      nickname: 'Oyuncu 1',
      discord: 'oyuncu1#0001',
      status: 'active',
      gameProfiles: [
        {
          gameId: gRes.game.id,
          gameNameSnapshot: gRes.game.name,
          inGameName: 'Oyuncu1#TR1',
          rank: 'Yücelik',
          division: '2',
          lpRrElo: '45 RR',
          primaryRole: 'Duelist',
        },
      ],
      customFields: [
        { title: 'Optimi ID', value: 'OPT-123456', note: 'Valorant turnuva hesabı' },
        { title: 'FACEIT', value: 'OyuncuHesabi' },
      ],
    });
    db = pRes.db;
    adapter.save(db);

    // Simulate page reload with a fresh adapter instance
    const reloaded = new LocalStorageAdapter(STORAGE_KEY).load();
    expect(reloaded.games).toHaveLength(1);
    expect(reloaded.players).toHaveLength(1);
    expect(reloaded.players[0].customFields).toHaveLength(2);
    expect(reloaded.players[0].customFields[0].title).toBe('Optimi ID');
    expect(reloaded.players[0].customFields[0].value).toBe('OPT-123456');
  });

  it('distinguishes empty local storage from corrupt data and never overwrites the corrupt value implicitly', () => {
    const emptyAdapter = new LocalStorageAdapter('empty-db');
    expect(emptyAdapter.load().tournaments).toEqual([]);
    expect(window.localStorage.getItem('empty-db')).toBeNull();
    emptyAdapter.save(createEmptyDatabase());
    expect(window.localStorage.getItem('empty-db')).not.toBeNull();

    const corruptRaw = '{"games":';
    window.localStorage.setItem('corrupt-db', corruptRaw);
    const corruptAdapter = new LocalStorageAdapter('corrupt-db');
    expect(() => corruptAdapter.load()).toThrow(/kayıt okunamadı/i);
    expect(() => corruptAdapter.save(createEmptyDatabase())).toThrow(/üzerine yazma engellendi/i);
    expect(window.localStorage.getItem('corrupt-db')).toBe(corruptRaw);

    corruptAdapter.replaceWithEmptyDatabase();
    expect(new LocalStorageAdapter('corrupt-db').load().tournaments).toEqual([]);
  });

  it('stores, preserves, and removes an optional per-game PNG banner', () => {
    let db = createEmptyDatabase();
    const created = addGame(db, {
      name: 'Valorant',
      ranks: [],
      roles: [],
      bannerImage: 'data:image/webp;base64,ZmFrZQ==',
    });
    db = created.db;
    expect(db.games[0].bannerImage).toBe('data:image/webp;base64,ZmFrZQ==');
    expect(normalizeDatabase(db).games[0].bannerImage).toBe('data:image/webp;base64,ZmFrZQ==');

    db = updateGame(db, created.game.id, {
      name: 'VALORANT',
      ranks: [],
      roles: [],
    });
    expect(db.games[0].bannerImage).toBe('data:image/webp;base64,ZmFrZQ==');

    db = updateGame(db, created.game.id, {
      name: 'VALORANT',
      ranks: [],
      roles: [],
      bannerImage: null,
    });
    expect(db.games[0].bannerImage).toBeUndefined();
  });

  it('migrates personalization defaults and includes them in JSON backup round trips', () => {
    const legacy = createEmptyDatabase();
    const migrated = normalizeDatabase({
      ...legacy,
      settings: {
        clubName: 'Mevcut Kulüp',
        defaultWinPoints: 4,
        defaultDrawPoints: 1,
        defaultLossPoints: 0,
      },
    });

    expect(migrated.settings.clubName).toBe('Mevcut Kulüp');
    expect(migrated.settings.applicationName).toBe('esports-manager');
    expect(migrated.settings.clubSlogan).toBe('');
    expect(migrated.settings.themeId).toBe('bordo');

    migrated.settings = {
      ...migrated.settings,
      applicationName: 'Yeni Uygulama',
      clubSlogan: 'Birlikte güçlüyüz',
      themeId: 'mavi',
      profileImageDataUrl: 'data:image/png;base64,ZmFrZQ==',
    };
    const restored = parseAndValidateBackup(
      JSON.stringify(createBackupPayload(migrated))
    ).database;
    expect(restored.settings).toEqual({
      ...migrated.settings,
      applicationName: 'esports-manager',
    });
  });

  it('defaults legacy tournament visibility to private while preserving tournament snapshots', () => {
    const game = addGame(createEmptyDatabase(), { name: 'Valorant', ranks: [], roles: [] });
    const created = createTournament(game.db, {
      name: 'Geçmiş Kupa',
      gameId: game.game.id,
      date: '2025-05-01',
      status: 'completed',
      visibility: 'public',
    });
    const source = {
      ...created.tournament,
      participants: [
        {
          id: 'participant-1',
          playerId: 'player-1',
          addedAt: '2025-04-01T00:00:00.000Z',
          playerSnapshot: {
            nickname: 'Oyuncu',
            customFields: [{ id: 'field-1', title: 'Takım', value: 'Bozok' }],
          },
        },
      ],
      bracketRounds: [
        {
          matchId: 'match-1',
          roundIndex: 0,
          matchOrder: 0,
          team1Id: 'team-1',
          team2Id: null,
          bestOf: 'Bo1' as const,
          status: 'completed' as const,
        },
      ],
      externalResults: [{ teamId: 'team-1', placement: '1.', notes: 'Finalist' }],
    };
    const { visibility: _visibility, ...legacyTournament } = source;
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const migrated = normalizeDatabase({
        ...created.db,
        tournaments: [legacyTournament],
      });

      expect(migrated.tournaments[0]).toMatchObject({
        visibility: 'private',
        participants: source.participants,
        bracketRounds: source.bracketRounds,
        externalResults: source.externalResults,
      });
      expect(normalizeDatabase(migrated)).toEqual(migrated);
      expect(
        parseAndValidateBackup(JSON.stringify(createBackupPayload(migrated))).database
      ).toEqual(migrated);
      expect(warning).toHaveBeenCalledWith(
        expect.stringContaining('visibility bulunamadı')
      );
    } finally {
      warning.mockRestore();
    }
  });

  it('quarantines unsupported or malformed tournaments without losing raw records', () => {
    const game = addGame(createEmptyDatabase(), { name: 'Valorant', ranks: [], roles: [] });
    const created = createTournament(game.db, {
      name: 'Bilinmeyen Durum',
      gameId: game.game.id,
      date: '2025-05-01',
      status: 'planned',
    });
    const unknownStatus = { ...created.tournament, status: 'published' };
    const malformed = { id: 'malformed', matches: 'not-an-array' };
    const invalidRecords = [unknownStatus, malformed, null];
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const normalized = normalizeDatabase({
        ...created.db,
        tournaments: invalidRecords,
      });

      expect(normalized.tournaments).toEqual([]);
      expect(normalized.invalidTournaments).toEqual(invalidRecords);
      expect(normalizeDatabase(normalized).invalidTournaments).toEqual(invalidRecords);
      expect(
        parseAndValidateBackup(JSON.stringify(createBackupPayload(normalized)))
          .database.invalidTournaments
      ).toEqual(invalidRecords);
    } finally {
      warning.mockRestore();
    }
  });

  it('quarantines malformed nested tournament records while preserving valid records and backups', () => {
    const game = addGame(createEmptyDatabase(), { name: 'Valorant', ranks: [], roles: [] });
    const created = createTournament(game.db, {
      name: 'Nested Veri Testi',
      gameId: game.game.id,
      date: '2025-05-01',
      status: 'planned',
    });
    const valid = { ...created.tournament, legacyField: { keep: true } };
    const badBracket = {
      ...created.tournament,
      id: 'bad-bracket',
      bracketRounds: [{
        matchId: 'match-1',
        roundIndex: 0,
        matchOrder: 'invalid',
        team1Id: null,
        team2Id: null,
        bestOf: 'Bo1',
        status: 'pending',
      }],
    };
    const badParticipantSnapshot = {
      ...created.tournament,
      id: 'bad-participant-snapshot',
      participants: [{
        id: 'participant-1',
        playerId: 'player-1',
        addedAt: '2025-04-01T00:00:00.000Z',
        playerSnapshot: { nickname: 'Oyuncu', customFields: 'invalid' },
      }],
    };
    const badPlayerGameSnapshot = {
      ...created.tournament,
      id: 'bad-player-game-snapshot',
      participants: [{
        id: 'participant-2',
        playerId: 'player-2',
        addedAt: '2025-04-01T00:00:00.000Z',
        playerSnapshot: {
          nickname: 'Oyuncu',
          gameProfile: { gameId: 'game-1', gameName: 'Valorant', rank: 7 },
          customFields: [],
        },
      }],
    };
    const badTournamentGameSnapshot = {
      ...created.tournament,
      id: 'bad-tournament-game-snapshot',
      gameSnapshot: { id: 'game-1', name: 7 },
    };
    const badExternalResult = {
      ...created.tournament,
      id: 'bad-external-result',
      externalResults: [{ teamId: 'team-1', placement: 1, notes: 'Finalist' }],
    };
    const badLegacyExternalResult = {
      ...created.tournament,
      id: 'bad-legacy-external-result',
      externalTournamentResults: [{ teamId: 'team-1', placement: '1.' }],
    };
    const rawRecords = [
      badBracket,
      badParticipantSnapshot,
      badPlayerGameSnapshot,
      badTournamentGameSnapshot,
      badExternalResult,
      badLegacyExternalResult,
      valid,
    ];
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const normalized = normalizeDatabase({
        ...created.db,
        tournaments: rawRecords,
      });

      expect(normalized.tournaments).toHaveLength(1);
      expect(normalized.tournaments[0]).toMatchObject({
        id: valid.id,
        legacyField: { keep: true },
      });
      expect(normalized.invalidTournaments).toEqual(rawRecords.slice(0, 6));
      expect(normalizeDatabase(normalized)).toEqual(normalized);

      const restored = parseAndValidateBackup(
        JSON.stringify(createBackupPayload(normalized))
      ).database;
      expect(restored.invalidTournaments).toEqual(rawRecords.slice(0, 6));
      expect(restored.tournaments).toEqual(normalized.tournaments);
    } finally {
      warning.mockRestore();
    }
  });

  it('creates persistent club teams and safely copies compatible rosters into tournaments', () => {
    let db = createEmptyDatabase();
    const valorant = addGame(db, { name: 'VALORANT', ranks: [], roles: [] });
    db = valorant.db;
    const cs2 = addGame(db, { name: 'CS2', ranks: [], roles: [] });
    db = cs2.db;

    const captain = upsertPlayer(db, {
      nickname: 'Kaptan',
      status: 'active',
      gameProfiles: [
        {
          gameId: valorant.game.id,
          gameNameSnapshot: valorant.game.name,
          inGameName: 'Kaptan#TR1',
          rank: 'Elmas',
        },
        {
          gameId: cs2.game.id,
          gameNameSnapshot: cs2.game.name,
          inGameName: 'KaptanCS',
          rank: 'Global',
        },
      ],
      customFields: [],
    });
    db = captain.db;
    const teammate = upsertPlayer(db, {
      nickname: 'Oyuncu',
      status: 'active',
      gameProfiles: [
        {
          gameId: valorant.game.id,
          gameNameSnapshot: valorant.game.name,
          inGameName: 'Oyuncu#TR1',
          rank: '',
        },
        {
          gameId: cs2.game.id,
          gameNameSnapshot: cs2.game.name,
          inGameName: 'OyuncuCS',
          rank: '',
        },
      ],
      customFields: [],
    });
    db = teammate.db;
    const tournamentResult = createTournament(db, {
      name: 'Valorant Kupası',
      gameId: valorant.game.id,
      date: '2026-07-01',
      status: 'planned',
    });
    db = tournamentResult.db;

    const clubTeamResult = createClubTeam(db, {
      name: 'Night Shift',
      tag: 'NS',
      gameId: valorant.game.id,
      captainId: captain.player.id,
      playerIds: [captain.player.id, teammate.player.id],
      substituteIds: [],
    });
    db = clubTeamResult.db;
    const storage = new LocalStorageAdapter('esports_manager_club_team_test');
    storage.save(db);
    const persistedDb = storage.load();
    expect(persistedDb.clubTeams).toHaveLength(1);
    expect(persistedDb.clubTeams[0]).toMatchObject({
      name: 'Night Shift',
      gameId: valorant.game.id,
      playerIds: [captain.player.id, teammate.player.id],
    });
    expect(
      parseAndValidateBackup(JSON.stringify(createBackupPayload(persistedDb))).database.clubTeams
    ).toEqual(persistedDb.clubTeams);
    expect(
      normalizeDatabase({
        ...persistedDb,
        clubTeams: undefined,
      }).clubTeams
    ).toEqual([]);

    const importedDb = importClubTeamToTournament(
      persistedDb,
      tournamentResult.tournament.id,
      clubTeamResult.team.id
    );
    const importedTournament = importedDb.tournaments[0];
    expect(importedTournament.participants.map((participant) => participant.playerId)).toEqual([
      captain.player.id,
      teammate.player.id,
    ]);
    expect(importedTournament.teams[0]).toMatchObject({
      clubTeamId: clubTeamResult.team.id,
      name: 'Night Shift',
      captainPlayerId: captain.player.id,
      starters: [captain.player.id, teammate.player.id],
      substitutes: [],
    });
    expect(importedTournament.teams[0].starters).not.toBe(clubTeamResult.team.playerIds);
    expect(() =>
      importClubTeamToTournament(
        importedDb,
        tournamentResult.tournament.id,
        clubTeamResult.team.id
      )
    ).toThrow(/zaten mevcut/i);

    const cs2TeamResult = createClubTeam(importedDb, {
      name: 'CS2 Team',
      gameId: cs2.game.id,
      captainId: captain.player.id,
      playerIds: [captain.player.id],
      substituteIds: [],
    });
    expect(() =>
      importClubTeamToTournament(
        cs2TeamResult.db,
        tournamentResult.tournament.id,
        cs2TeamResult.team.id
      )
    ).toThrow(/farklı oyuna/i);

    const updated = updateClubTeam(importedDb, clubTeamResult.team.id, {
      name: 'Night Shift Academy',
      tag: 'NSA',
      gameId: valorant.game.id,
      captainId: captain.player.id,
      playerIds: [captain.player.id],
      substituteIds: [teammate.player.id],
    });
    expect(updated.tournaments[0].teams[0].starters).toEqual([
      captain.player.id,
      teammate.player.id,
    ]);
    expect(deleteClubTeam(updated, clubTeamResult.team.id).clubTeams).toHaveLength(0);
    storage.clear();
  });

  it('preserves tournament participant & game snapshots when central pool player or game is edited/deleted', () => {
    let db = createEmptyDatabase();
    const gRes = addGame(db, {
      name: 'Valorant',
      ranks: ['Altın', 'Platin'],
      roles: ['Duelist'],
    });
    db = gRes.db;

    const pRes = upsertPlayer(db, {
      nickname: 'BozokKaptan',
      status: 'active',
      gameProfiles: [
        {
          gameId: gRes.game.id,
          gameNameSnapshot: gRes.game.name,
          inGameName: 'Bozok#TR1',
          rank: 'Elmas',
          division: '1',
          primaryRole: 'Duelist',
        },
      ],
      customFields: [{ title: 'Optimi ID', value: 'OPT-999' }],
    });
    db = pRes.db;

    const tRes = createTournament(db, {
      name: 'VALORANT TURNUVASI',
      gameId: gRes.game.id,
      date: '2026-12-06',
      startTime: '20:00',
      status: 'completed',
    });
    db = tRes.db;

    db = addParticipantsToTournament(db, tRes.tournament.id, [pRes.player.id]);
    // Adding same player twice must not duplicate
    db = addParticipantsToTournament(db, tRes.tournament.id, [pRes.player.id]);
    expect(db.tournaments[0].participants).toHaveLength(1);

    // Now edit central player rank & then delete player and game
    db = upsertPlayer(
      db,
      {
        nickname: 'BozokKaptan',
        status: 'active',
        gameProfiles: [
          {
            gameId: gRes.game.id,
            gameNameSnapshot: gRes.game.name,
            inGameName: 'Bozok#TR1',
            rank: 'Radyant',
          },
        ],
        customFields: [],
      },
      pRes.player.id
    ).db;

    db = deletePlayerFromPool(db, pRes.player.id);
    db = deleteGame(db, gRes.game.id);

    expect(db.players).toHaveLength(0);
    expect(db.games).toHaveLength(0);

    // Historical tournament snapshot must remain intact!
    const archivedTournament = db.tournaments[0];
    expect(archivedTournament.gameSnapshot.name).toBe('Valorant');
    expect(archivedTournament.participants).toHaveLength(1);
    expect(archivedTournament.participants[0].playerSnapshot.nickname).toBe('BozokKaptan');
    expect(archivedTournament.participants[0].playerSnapshot.gameProfile?.rank).toBe('Elmas');
    expect(archivedTournament.participants[0].playerSnapshot.customFields[0].value).toBe('OPT-999');
  });

  it('enforces manual team rules: 1-team-per-player, captain only from starters, safe team deletion', () => {
    let db = createEmptyDatabase();
    const g = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = g.db;

    const p1 = upsertPlayer(db, {
      nickname: 'Oyuncu 1',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    });
    db = p1.db;

    const p2 = upsertPlayer(db, {
      nickname: 'Oyuncu 2',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    });
    db = p2.db;

    const t = createTournament(db, {
      name: 'VALORANT TURNUVASI',
      gameId: g.game.id,
      date: '2026-12-06',
      status: 'ongoing',
    });
    db = t.db;
    const trnId = t.tournament.id;

    db = addParticipantsToTournament(db, trnId, [p1.player.id, p2.player.id]);

    const tm1 = createTeamInTournament(db, trnId, 'BOZOK');
    db = tm1.db;
    const tm2 = createTeamInTournament(db, trnId, 'TEAM ALPHA');
    db = tm2.db;

    // Assign p1 as starter & captain of BOZOK
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p1.player.id, 'starter');
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p2.player.id, 'substitute');
    db = setTeamCaptain(db, trnId, tm1.team.id, p1.player.id);

    // Substitute cannot be captain
    expect(() => setTeamCaptain(db, trnId, tm1.team.id, p2.player.id)).toThrow();

    // Moving p1 to substitute clears captaincy
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p1.player.id, 'substitute');
    let bozok = db.tournaments[0].teams.find((tm) => tm.id === tm1.team.id)!;
    expect(bozok.captainPlayerId).toBeUndefined();
    expect(bozok.starters).toHaveLength(0);
    expect(bozok.substitutes).toHaveLength(2);

    // Move p1 back to starter, set captain, then move p1 to TEAM ALPHA -> must be removed from BOZOK
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p1.player.id, 'starter');
    db = setTeamCaptain(db, trnId, tm1.team.id, p1.player.id);
    db = assignPlayerToTeam(db, trnId, tm2.team.id, p1.player.id, 'starter');

    bozok = db.tournaments[0].teams.find((tm) => tm.id === tm1.team.id)!;
    const alpha = db.tournaments[0].teams.find((tm) => tm.id === tm2.team.id)!;
    expect(bozok.starters).not.toContain(p1.player.id);
    expect(bozok.captainPlayerId).toBeUndefined();
    expect(alpha.starters).toContain(p1.player.id);

    // Deleting TEAM ALPHA returns p1 to unassigned participant pool
    db = deleteTeamFromTournament(db, trnId, tm2.team.id);
    const unassigned = getUnassignedParticipants(db.tournaments[0]);
    expect(unassigned.map((u) => u.playerId)).toEqual([p1.player.id]);

    // Removing player from team returns them to unassigned pool
    db = removePlayerFromTeam(db, trnId, tm1.team.id, p2.player.id);
    expect(getUnassignedParticipants(db.tournaments[0])).toHaveLength(2);

    // Removing participant removes them from tournament
    db = removeParticipantFromTournament(db, trnId, p2.player.id);
    expect(db.tournaments[0].participants).toHaveLength(1);
  });

  it('calculates fixture standings, clones tournaments, exports Discord/CSV/TXT, and validates JSON backup', () => {
    let db = createEmptyDatabase();
    const g = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = g.db;

    const p1 = upsertPlayer(db, {
      nickname: 'Oyuncu 1',
      status: 'active',
      gameProfiles: [
        {
          gameId: g.game.id,
          gameNameSnapshot: g.game.name,
          inGameName: 'Oyuncu1#TR',
          rank: 'Elmas',
          customScore: '850',
          division: 'legacy-kume',
          lpRrElo: 'legacy-kp',
        },
      ],
      customFields: [],
    });
    db = p1.db;
    const p2 = upsertPlayer(db, { nickname: 'Oyuncu 2', status: 'active', gameProfiles: [], customFields: [] });
    db = p2.db;

    const t = createTournament(db, {
      name: 'VALORANT TURNUVASI',
      gameId: g.game.id,
      date: '2026-12-06',
      startTime: '20:00',
      status: 'ongoing',
    });
    db = t.db;
    const trnId = t.tournament.id;

    const tm1 = createTeamInTournament(db, trnId, 'BOZOK');
    db = tm1.db;
    const tm2 = createTeamInTournament(db, trnId, 'TEAM ALPHA');
    db = tm2.db;

    db = assignPlayerToTeam(db, trnId, tm1.team.id, p1.player.id, 'starter');
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p2.player.id, 'substitute');
    db = setTeamCaptain(db, trnId, tm1.team.id, p1.player.id);
    db = updateTournamentGeneralNotes(db, trnId, 'Başlangıç: 20.00');
    db = updateTeamNotes(db, trnId, tm1.team.id, 'BOZOK özel not');

    // Fixtures: BOZOK 13 - 7 TEAM ALPHA
    db = upsertMatchInTournament(db, trnId, {
      roundLabel: '1. Maç',
      teamAId: tm1.team.id,
      teamBId: tm2.team.id,
      scoreA: 13,
      scoreB: 7,
      status: 'completed',
    });

    const standings = calculateStandings(db.tournaments[0], db.settings);
    expect(standings[0].teamName).toBe('BOZOK');
    expect(standings[0].points).toBe(3);
    expect(standings[0].scoreDiff).toBe(6);
    expect(standings[1].teamName).toBe('TEAM ALPHA');
    expect(standings[1].losses).toBe(1);

    // Discord format output matches exact spec
    const discordSingle = formatSingleTeamDiscord(
      db.tournaments[0],
      db.tournaments[0].teams[0],
      true
    );
    expect(discordSingle).toContain('VALORANT TURNUVASI');
    expect(discordSingle).toContain('06/12/2026');
    expect(discordSingle).toContain('TAKIM: BOZOK');
    expect(discordSingle).toContain('Kaptan: Oyuncu 1');
    expect(discordSingle).toContain('As Oyuncular:\nOyuncu 1');
    expect(discordSingle).toContain('Yedekler:\nOyuncu 2');

    expect(formatAllTeamsDiscord(db.tournaments[0])).toContain('TEAM ALPHA');
    expect(formatTournamentFullText(db.tournaments[0])).toContain('Başlangıç: 20.00');
    const teamsCsv = exportTournamentTeamsCsv(db.tournaments[0]);
    expect(teamsCsv).toContain('Rank,Puan,Ana Rol');
    expect(teamsCsv).toContain('BOZOK,As Oyuncu,Evet,Oyuncu 1,Oyuncu1#TR,Elmas,850');
    expect(teamsCsv).not.toContain('Küme');
    expect(teamsCsv).not.toContain('LP/RR/ELO');
    expect(teamsCsv).not.toContain('legacy-kume');
    expect(teamsCsv).not.toContain('legacy-kp');

    // Clone tournament
    const cloned = cloneTournament(db, trnId, {
      newName: 'VALORANT TURNUVASI #2',
      newDate: '2026-12-13',
      copyParticipants: true,
      copyTeams: true,
      copyNotes: true,
    });
    expect(cloned.tournament.status).toBe('planned');
    expect(cloned.tournament.teams).toHaveLength(2);
    expect(cloned.tournament.matches).toHaveLength(0);

    // JSON Backup & Restore validation
    const json = JSON.stringify(createBackupPayload(cloned.db));
    const restored = parseAndValidateBackup(json);
    expect(restored.database.tournaments).toHaveLength(2);
    expect(() => parseAndValidateBackup('{invalid json')).toThrow();
    expect(() => parseAndValidateBackup('{"hello": "world"}')).toThrow();
  });

  it('supports intra-team ordering (beginning, middle, end) for starters & substitutes, cross-team indexed move, and Turkish search', () => {
    let db = createEmptyDatabase();
    const g = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = g.db;

    const p1 = upsertPlayer(db, { nickname: 'İsmet', status: 'active', gameProfiles: [], customFields: [] });
    db = p1.db;
    const p2 = upsertPlayer(db, { nickname: 'Çağrı', status: 'active', gameProfiles: [], customFields: [] });
    db = p2.db;
    const p3 = upsertPlayer(db, { nickname: 'Şahin', status: 'active', gameProfiles: [], customFields: [] });
    db = p3.db;
    const p4 = upsertPlayer(db, { nickname: 'Gökhan', status: 'active', gameProfiles: [], customFields: [] });
    db = p4.db;
    const s1 = upsertPlayer(db, { nickname: 'Yedek A', status: 'active', gameProfiles: [], customFields: [] });
    db = s1.db;
    const s2 = upsertPlayer(db, { nickname: 'Yedek B', status: 'active', gameProfiles: [], customFields: [] });
    db = s2.db;

    // Turkish search verification
    expect(matchesSearch(['İsmet'], 'ismet')).toBe(true);
    expect(matchesSearch(['İsmet'], 'SMET')).toBe(true);
    expect(matchesSearch(['Çağrı'], 'cagri')).toBe(true);
    expect(matchesSearch(['Şahin'], 'SAH')).toBe(true);
    expect(matchesSearch(['Gökhan'], 'gok')).toBe(true);

    const t = createTournament(db, {
      name: 'TEST TURNUVA',
      gameId: g.game.id,
      date: '2026-12-06',
      status: 'ongoing',
    });
    db = t.db;
    const trnId = t.tournament.id;

    const tm1 = createTeamInTournament(db, trnId, 'BOZOK');
    db = tm1.db;
    const tm2 = createTeamInTournament(db, trnId, 'ALPHA');
    db = tm2.db;

    // Add 4 starters & 2 subs to BOZOK
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p1.player.id, 'starter');
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p2.player.id, 'starter');
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p3.player.id, 'starter');
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p4.player.id, 'starter');
    db = setTeamCaptain(db, trnId, tm1.team.id, p1.player.id);
    db = assignPlayerToTeam(db, trnId, tm1.team.id, s1.player.id, 'substitute');
    db = assignPlayerToTeam(db, trnId, tm1.team.id, s2.player.id, 'substitute');

    // Move p1 (captain) from index 0 to slot 3 (between p3 and p4)
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p1.player.id, 'starter', 3);
    let bozok = db.tournaments[0].teams.find((tm) => tm.id === tm1.team.id)!;
    expect(bozok.starters).toEqual([p2.player.id, p3.player.id, p1.player.id, p4.player.id]);
    expect(bozok.captainPlayerId).toBe(p1.player.id);

    // Move p4 from index 3 to slot 0 (beginning)
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p4.player.id, 'starter', 0);
    bozok = db.tournaments[0].teams.find((tm) => tm.id === tm1.team.id)!;
    expect(bozok.starters).toEqual([p4.player.id, p2.player.id, p3.player.id, p1.player.id]);

    // Move p4 from index 0 to slot 4 (end)
    db = assignPlayerToTeam(db, trnId, tm1.team.id, p4.player.id, 'starter', 4);
    bozok = db.tournaments[0].teams.find((tm) => tm.id === tm1.team.id)!;
    expect(bozok.starters).toEqual([p2.player.id, p3.player.id, p1.player.id, p4.player.id]);

    // Reorder substitutes independently: move s2 (index 1) before s1 (slot 0)
    db = assignPlayerToTeam(db, trnId, tm1.team.id, s2.player.id, 'substitute', 0);
    bozok = db.tournaments[0].teams.find((tm) => tm.id === tm1.team.id)!;
    expect(bozok.substitutes).toEqual([s2.player.id, s1.player.id]);

    // Cross-team transfer: move p2 to ALPHA starter, then move p3 to ALPHA at index 0 (before p2)
    db = assignPlayerToTeam(db, trnId, tm2.team.id, p2.player.id, 'starter');
    db = assignPlayerToTeam(db, trnId, tm2.team.id, p3.player.id, 'starter', 0);
    bozok = db.tournaments[0].teams.find((tm) => tm.id === tm1.team.id)!;
    const alpha = db.tournaments[0].teams.find((tm) => tm.id === tm2.team.id)!;
    expect(bozok.starters).toEqual([p1.player.id, p4.player.id]);
    expect(alpha.starters).toEqual([p3.player.id, p2.player.id]);
  });
});
