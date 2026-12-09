import { describe, expect, it } from 'vitest';
import { addGame, upsertPlayer } from './domain';
import { createEmptyDatabase } from './storage';
import {
  applyBulkPlayerImport,
  parseBulkPlayerImport,
} from './bulkPlayerImport';

describe('bulk player import', () => {
  it('parses Turkish CSV headers, quoted commas, and UTF-8 names', () => {
    const rows = parseBulkPlayerImport(
      'Kullanıcı Adı,Gerçek İsim,Discord Adı,Oyun Adı,Rank,Puan\n' +
        'Ayaz,"Ayaz, Şahin",ayaz#1234,Valorant,Elmas,1200',
      []
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      rowNumber: 2,
      nickname: 'Ayaz',
      realName: 'Ayaz, Şahin',
      discord: 'ayaz#1234',
      gameName: 'Valorant',
      rank: 'Elmas',
      score: '1200',
      status: 'new',
    });
  });

  it('supports tab-delimited data, headerless six-column rows, and one name per line', () => {
    const tabRows = parseBulkPlayerImport(
      'Username\tRealName\tDiscord\tGame\tRank\tScore\nayaz\tAyaz Şahin\tayaz#123\tValorant\tElmas\t5',
      []
    );
    expect(tabRows[0]).toMatchObject({
      nickname: 'ayaz',
      realName: 'Ayaz Şahin',
      score: '5',
    });

    const csvRows = parseBulkPlayerImport('Yeni,Gerçek Ad,discord,Valorant,Altın,99', []);
    expect(csvRows[0]).toMatchObject({
      nickname: 'Yeni',
      realName: 'Gerçek Ad',
      gameName: 'Valorant',
      rank: 'Altın',
      score: '99',
    });

    const nameRows = parseBulkPlayerImport('  Birinci  \nİkinci\nÜçüncü', []);
    expect(nameRows.map((row) => row.nickname)).toEqual(['Birinci', 'İkinci', 'Üçüncü']);
    expect(nameRows.every((row) => row.status === 'new')).toBe(true);
  });

  it('maps Google Forms headers and skips a timestamp column', () => {
    const rows = parseBulkPlayerImport(
      'Timestamp,Kullanıcı Adı,Gerçek İsim,Discord Adı,Oyun Adı,Oyun İçi Kullanıcı Adı,Rank,Optimi ID\n' +
        '2025-03-01 10:30:00,Ayaz,"Ayaz, Şahin",ayaz#1234,Valorant,Ayaz#TR1,Elmas,OPT-42',
      []
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      rowNumber: 2,
      nickname: 'Ayaz',
      realName: 'Ayaz, Şahin',
      discord: 'ayaz#1234',
      gameName: 'Valorant',
      inGameName: 'Ayaz#TR1',
      rank: 'Elmas',
      optimiId: 'OPT-42',
      status: 'new',
    });
  });

  it('maps seven headerless columns with or without a leading timestamp', () => {
    const rows = parseBulkPlayerImport(
      'Ayaz,Ayaz Şahin,ayaz#1,Valorant,Ayaz#TR1,Elmas,OPT-1',
      []
    );
    const timestampedRows = parseBulkPlayerImport(
      '2025-03-01 10:30:00,Deniz,Deniz Kaya,deniz#2,Valorant,Deniz#TR1,Altın,OPT-2',
      []
    );

    expect(rows[0]).toMatchObject({
      nickname: 'Ayaz',
      inGameName: 'Ayaz#TR1',
      rank: 'Elmas',
      optimiId: 'OPT-1',
    });
    expect(timestampedRows[0]).toMatchObject({
      nickname: 'Deniz',
      inGameName: 'Deniz#TR1',
      rank: 'Altın',
      optimiId: 'OPT-2',
    });
  });

  it('treats DİĞER and DIGER as no game selection and imports general player details', () => {
    let db = createEmptyDatabase();
    const rows = parseBulkPlayerImport(
      'Kullanıcı Adı,Gerçek İsim,Discord Adı,Oyun Adı,Oyun İçi Kullanıcı Adı,Rank,Optimi ID\n' +
        'Ayaz,Ayaz Şahin,ayaz#1,DİĞER,GameTag,Elmas,OPT-1\n' +
        'Deniz,Deniz Kaya,deniz#2,dIgEr,,,OPT-2',
      db.players
    );

    expect(rows.map((row) => row.status)).toEqual(['new', 'new']);
    const result = applyBulkPlayerImport(db, rows, 'skip');
    db = result.db;

    expect(db.players).toHaveLength(2);
    expect(db.games).toHaveLength(0);
    expect(db.players.find((player) => player.nickname === 'Ayaz')).toMatchObject({
      realName: 'Ayaz Şahin',
      discord: 'ayaz#1',
      gameProfiles: [],
      customFields: [expect.objectContaining({ title: 'Optimi ID', value: 'OPT-1' })],
    });
    expect(db.players.find((player) => player.nickname === 'Deniz')).toMatchObject({
      realName: 'Deniz Kaya',
      discord: 'deniz#2',
      gameProfiles: [],
      customFields: [expect.objectContaining({ title: 'Optimi ID', value: 'OPT-2' })],
    });
  });

  it('accepts an empty rank for a selected game and imports a populated rank unchanged', () => {
    const gameResult = addGame(createEmptyDatabase(), {
      name: 'Valorant',
      ranks: [],
      roles: [],
    });
    const rows = parseBulkPlayerImport(
      'Kullanıcı Adı,Oyun Adı,Rank\nYeni Ranksız,Valorant,\nRanklı,Valorant,  Yücelik  ',
      []
    );
    expect(rows.map((row) => row.status)).toEqual(['new', 'new']);

    const result = applyBulkPlayerImport(gameResult.db, rows, 'skip');
    expect(result.db.players.find((player) => player.nickname === 'Yeni Ranksız')?.gameProfiles[0])
      .toMatchObject({ rank: '' });
    expect(result.db.players.find((player) => player.nickname === 'Ranklı')?.gameProfiles[0])
      .toMatchObject({ rank: 'Yücelik' });
  });

  it('marks existing and repeated normalized usernames as duplicates and validates missing fields', () => {
    const db = createEmptyDatabase();
    const created = upsertPlayer(db, {
      nickname: ' Ayaz ',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    });
    const rows = parseBulkPlayerImport(
      'Kullanıcı Adı,Oyun Adı,Rank,Puan\nayaz,Valorant,Elmas,10\nAYAZ,CS2,Altın,20\n,Valorant,Elmas,3\nYeni,,Elmas,5',
      created.db.players
    );

    expect(rows.map((row) => row.status)).toEqual([
      'duplicate',
      'duplicate',
      'invalid',
      'invalid',
    ]);
    expect(rows[2].error).toContain('Kullanıcı adı');
    expect(rows[3].error).toContain('Oyun Adı');
  });

  it('skips duplicates by default and merges only imported non-empty fields when updating', () => {
    let db = createEmptyDatabase();
    const valorant = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = valorant.db;
    const existing = upsertPlayer(db, {
      nickname: 'Ayaz',
      realName: 'Mevcut İsim',
      discord: 'mevcut#123',
      status: 'active',
      gameProfiles: [
        {
          gameId: valorant.game.id,
          gameNameSnapshot: 'Valorant',
          inGameName: 'Ayaz#1',
          rank: 'Bronz',
          customScore: '10',
        },
      ],
      customFields: [],
    });
    db = existing.db;

    const rows = parseBulkPlayerImport(
      'Username,RealName,Discord,GameName,Rank,Score\n ayaz ,, ,Valorant,Elmas,99\nAyaz,,new#456,CS2,Altın,',
      db.players
    );
    const skipped = applyBulkPlayerImport(db, rows, 'skip');
    expect(skipped.updated).toBe(0);
    expect(skipped.skipped).toBe(2);
    expect(skipped.db.players[0].gameProfiles[0].rank).toBe('Bronz');

    const imported = applyBulkPlayerImport(db, rows, 'update');
    expect(imported.created).toBe(0);
    expect(imported.updated).toBe(2);
    expect(imported.db.players).toHaveLength(1);
    expect(imported.db.players[0].realName).toBe('Mevcut İsim');
    expect(imported.db.players[0].discord).toBe('new#456');
    expect(imported.db.players[0].gameProfiles).toHaveLength(2);
    expect(imported.db.players[0].gameProfiles[0]).toMatchObject({
      rank: 'Elmas',
      customScore: '99',
    });
    expect(imported.db.players[0].gameProfiles[1]).toMatchObject({
      gameId: '',
      gameNameSnapshot: 'CS2',
      rank: 'Altın',
      customScore: '',
    });
    expect(db.players[0].gameProfiles[0].rank).toBe('Bronz');
  });

  it('creates new players with a mapped game profile in a single import result', () => {
    const gameResult = addGame(createEmptyDatabase(), {
      name: 'VALORANT',
      ranks: [],
      roles: [],
    });
    const rows = parseBulkPlayerImport(
      'KullaniciAdi,OyunAdi,Rank,Puan\nYeni Oyuncu,Valorant,Platin,420',
      []
    );
    const result = applyBulkPlayerImport(gameResult.db, rows, 'skip');

    expect(result.created).toBe(1);
    expect(result.db.players).toHaveLength(1);
    expect(result.db.players[0].gameProfiles[0]).toMatchObject({
      gameId: gameResult.game.id,
      gameNameSnapshot: 'VALORANT',
      rank: 'Platin',
      customScore: '420',
    });
  });

  it('creates Google Forms profiles with manual fields empty and preserves them on updates', () => {
    let db = createEmptyDatabase();
    const gameResult = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = gameResult.db;
    const newPlayerRows = parseBulkPlayerImport(
      'Kullanıcı Adı,Gerçek İsim,Discord Adı,Oyun Adı,Oyun İçi Kullanıcı Adı,Rank,Optimi ID\n' +
        'Yeni Oyuncu,Yeni İsim,yeni#1,Valorant,Yeni#TR1,Elmas,OPT-NEW',
      db.players
    );
    const created = applyBulkPlayerImport(db, newPlayerRows, 'skip');
    const newPlayer = created.db.players[0];
    expect(newPlayer.gameProfiles[0]).toMatchObject({
      inGameName: 'Yeni#TR1',
      rank: 'Elmas',
    });
    expect(newPlayer.gameProfiles[0].primaryRole).toBe('');
    expect(newPlayer.gameProfiles[0].secondaryRole).toBe('');
    expect(newPlayer.gameProfiles[0].customScore).toBe('');
    expect(newPlayer.gameProfiles[0].notes).toBe('');
    expect(newPlayer.customFields).toContainEqual(
      expect.objectContaining({ title: 'Optimi ID', value: 'OPT-NEW' })
    );

    const existingPlayer = upsertPlayer(db, {
      nickname: 'Mevcut',
      status: 'passive',
      generalNotes: 'Genel not korunmalı',
      gameProfiles: [
        {
          gameId: gameResult.game.id,
          gameNameSnapshot: 'Valorant',
          inGameName: 'Eski#TR1',
          rank: 'Bronz',
          primaryRole: 'Düellocu',
          secondaryRole: 'Kontrol Uzmanı',
          customScore: '1250',
          notes: 'Profil notu korunmalı',
        },
      ],
      customFields: [
        { title: 'optimi id', value: 'OLD', note: 'alan notu' },
        { title: 'FACEIT', value: 'FACEIT-1' },
      ],
    });
    const originalOptimiField = existingPlayer.db.players[0].customFields.find(
      (field) => field.title === 'optimi id'
    );
    const updateRows = parseBulkPlayerImport(
      'Kullanıcı Adı,Gerçek İsim,Discord Adı,Oyun Adı,Oyun İçi Kullanıcı Adı,Rank,Optimi ID\n' +
        'Mevcut,,,Valorant,Yeni#TR1,Elmas,OPT-UPDATED',
      existingPlayer.db.players
    );
    const updated = applyBulkPlayerImport(existingPlayer.db, updateRows, 'update');
    const player = updated.db.players[0];
    expect(player.status).toBe('passive');
    expect(player.generalNotes).toBe('Genel not korunmalı');
    expect(player.gameProfiles[0]).toMatchObject({
      inGameName: 'Yeni#TR1',
      rank: 'Elmas',
      primaryRole: 'Düellocu',
      secondaryRole: 'Kontrol Uzmanı',
      customScore: '1250',
      notes: 'Profil notu korunmalı',
    });
    expect(player.customFields).toHaveLength(2);
    expect(player.customFields.find((field) => field.title === 'Optimi ID')).toEqual({
      ...originalOptimiField,
      title: 'Optimi ID',
      value: 'OPT-UPDATED',
    });
    expect(player.customFields.find((field) => field.title === 'FACEIT')).toMatchObject({
      title: 'FACEIT',
      value: 'FACEIT-1',
    });
  });

  it('clears an existing game profile rank when the imported rank is blank', () => {
    const gameResult = addGame(createEmptyDatabase(), {
      name: 'Valorant',
      ranks: [],
      roles: [],
    });
    const existing = upsertPlayer(gameResult.db, {
      nickname: 'Mevcut',
      status: 'active',
      gameProfiles: [
        {
          gameId: gameResult.game.id,
          gameNameSnapshot: 'Valorant',
          inGameName: 'Mevcut#TR1',
          rank: 'Elmas',
        },
      ],
      customFields: [],
    });
    const rows = parseBulkPlayerImport(
      'Kullanıcı Adı,Oyun Adı,Rank\nMevcut,Valorant,',
      existing.db.players
    );

    const result = applyBulkPlayerImport(existing.db, rows, 'update');
    expect(result.db.players[0].gameProfiles[0].rank).toBe('');
  });
});
