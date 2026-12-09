import {
  AppSettings,
  BracketBestOf,
  BracketMatch,
  ClubTeam,
  EsportsDatabase,
  Game,
  MatchStatus,
  Player,
  PlayerCustomField,
  PlayerGameProfile,
  TeamRoleType,
  TeamStandingRow,
  Tournament,
  TournamentCategory,
  TournamentExternalResult,
  TournamentMatch,
  TournamentParticipant,
  TournamentPlayerSnapshot,
  TournamentStatus,
  TournamentTeam,
  TournamentVisibility,
} from '../types/esports';
import { generateId } from '../utils/id';

// ---------- HELPERS ----------

export function createPlayerSnapshotForTournament(
  player: Player,
  gameId: string,
  gameNameFallback: string
): TournamentPlayerSnapshot {
  const matchedProfile = player.gameProfiles.find((gp) => gp.gameId === gameId);
  return {
    nickname: player.nickname,
    realName: player.realName,
    discord: player.discord,
    generalNotes: player.generalNotes,
    gameProfile: matchedProfile
      ? {
          gameId: matchedProfile.gameId,
          gameName: matchedProfile.gameNameSnapshot || gameNameFallback,
          inGameName: matchedProfile.inGameName,
          rank: matchedProfile.rank,
          primaryRole: matchedProfile.primaryRole,
          secondaryRole: matchedProfile.secondaryRole,
          customScore: matchedProfile.customScore,
          notes: matchedProfile.notes,
        }
      : undefined,
    customFields: player.customFields.map((cf) => ({ ...cf })),
  };
}

export function getParticipantDisplayName(participant: TournamentParticipant): string {
  return participant.playerSnapshot.nickname;
}

export function getUnassignedParticipants(tournament: Tournament): TournamentParticipant[] {
  const assignedPlayerIds = new Set<string>();
  for (const team of tournament.teams) {
    for (const id of team.starters) assignedPlayerIds.add(id);
    for (const id of team.substitutes) assignedPlayerIds.add(id);
  }
  return tournament.participants.filter((p) => !assignedPlayerIds.has(p.playerId));
}

export function findPlayerTeam(
  tournament: Tournament,
  playerId: string
): { team: TournamentTeam; role: TeamRoleType } | null {
  for (const team of tournament.teams) {
    if (team.starters.includes(playerId)) {
      return { team, role: 'starter' };
    }
    if (team.substitutes.includes(playerId)) {
      return { team, role: 'substitute' };
    }
  }
  return null;
}

// ---------- GAME OPERATIONS ----------

export interface GameInput {
  name: string;
  shortName?: string;
  ranks: string[];
  roles: string[];
  scoreLabel?: string;
  ratingLabel?: string;
  bannerImage?: string | null;
  notes?: string;
}

export function addGame(db: EsportsDatabase, input: GameInput): { db: EsportsDatabase; game: Game } {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Oyun adı boş bırakılamaz.');
  }
  const now = new Date().toISOString();
  const game: Game = {
    id: generateId('game'),
    name: trimmedName,
    shortName: input.shortName?.trim() || undefined,
    ranks: input.ranks.map((r) => r.trim()).filter(Boolean),
    roles: input.roles.map((r) => r.trim()).filter(Boolean),
    scoreLabel: input.scoreLabel?.trim() || undefined,
    ratingLabel: input.ratingLabel?.trim() || undefined,
    bannerImage: input.bannerImage || undefined,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  return {
    db: { ...db, games: [...db.games, game] },
    game,
  };
}

export function updateGame(db: EsportsDatabase, gameId: string, input: GameInput): EsportsDatabase {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Oyun adı boş bırakılamaz.');
  }
  const now = new Date().toISOString();
  const nextGames = db.games.map((g) =>
    g.id === gameId
      ? {
          ...g,
          name: trimmedName,
          shortName: input.shortName?.trim() || undefined,
          ranks: input.ranks.map((r) => r.trim()).filter(Boolean),
          roles: input.roles.map((r) => r.trim()).filter(Boolean),
          scoreLabel: input.scoreLabel?.trim() || undefined,
          ratingLabel: input.ratingLabel?.trim() || undefined,
          bannerImage:
            input.bannerImage === null ? undefined : input.bannerImage ?? g.bannerImage,
          notes: input.notes?.trim() || undefined,
          updatedAt: now,
        }
      : g
  );

  // Update live player profile gameNameSnapshot for consistency, while keeping historical tournament snapshots intact!
  const nextPlayers = db.players.map((p) => ({
    ...p,
    gameProfiles: p.gameProfiles.map((gp) =>
      gp.gameId === gameId ? { ...gp, gameNameSnapshot: trimmedName } : gp
    ),
  }));

  return {
    ...db,
    games: nextGames,
    players: nextPlayers,
  };
}

export function deleteGame(db: EsportsDatabase, gameId: string): EsportsDatabase {
  // Past tournaments preserve their gameSnapshot automatically!
  return {
    ...db,
    games: db.games.filter((g) => g.id !== gameId),
  };
}

// ---------- PLAYER OPERATIONS ----------

export interface PlayerInput {
  nickname: string;
  realName?: string;
  discord?: string;
  generalNotes?: string;
  status: 'active' | 'passive';
  gameProfiles: Omit<PlayerGameProfile, 'id'>[];
  customFields: Omit<PlayerCustomField, 'id'>[];
}

export function upsertPlayer(
  db: EsportsDatabase,
  input: PlayerInput,
  existingPlayerId?: string
): { db: EsportsDatabase; player: Player } {
  const nickname = input.nickname.trim();
  if (!nickname) {
    throw new Error('Oyuncu adı / kullanıcı adı zorunludur.');
  }

  const now = new Date().toISOString();
  const cleanGameProfiles: PlayerGameProfile[] = input.gameProfiles.map((gp) => ({
    id: generateId('gp'),
    gameId: gp.gameId,
    gameNameSnapshot: gp.gameNameSnapshot.trim(),
    inGameName: gp.inGameName.trim(),
    rank: gp.rank.trim(),
    primaryRole: gp.primaryRole?.trim() || undefined,
    secondaryRole: gp.secondaryRole?.trim() || undefined,
    customScore: gp.customScore?.trim() || undefined,
    notes: gp.notes?.trim() || undefined,
  }));

  const cleanCustomFields: PlayerCustomField[] = input.customFields
    .filter((cf) => cf.title.trim() || cf.value.trim())
    .map((cf) => ({
      id: generateId('cf'),
      title: cf.title.trim(),
      value: cf.value.trim(),
      note: cf.note?.trim() || undefined,
    }));

  if (existingPlayerId) {
    const existing = db.players.find((p) => p.id === existingPlayerId);
    if (!existing) {
      throw new Error('Düzenlenecek oyuncu bulunamadı.');
    }
    const updated: Player = {
      ...existing,
      nickname,
      realName: input.realName?.trim() || undefined,
      discord: input.discord?.trim() || undefined,
      generalNotes: input.generalNotes?.trim() || undefined,
      status: input.status,
      gameProfiles: cleanGameProfiles,
      customFields: cleanCustomFields,
      updatedAt: now,
    };
    return {
      db: {
        ...db,
        players: db.players.map((p) => (p.id === existingPlayerId ? updated : p)),
      },
      player: updated,
    };
  }

  const created: Player = {
    id: generateId('player'),
    nickname,
    realName: input.realName?.trim() || undefined,
    discord: input.discord?.trim() || undefined,
    generalNotes: input.generalNotes?.trim() || undefined,
    status: input.status,
    gameProfiles: cleanGameProfiles,
    customFields: cleanCustomFields,
    createdAt: now,
    updatedAt: now,
  };

  return {
    db: { ...db, players: [created, ...db.players] },
    player: created,
  };
}

export function deletePlayerFromPool(db: EsportsDatabase, playerId: string): EsportsDatabase {
  // Past & existing tournament participant snapshots stay intact!
  return {
    ...db,
    players: db.players.filter((p) => p.id !== playerId),
  };
}

// ---------- TOURNAMENT OPERATIONS ----------

export interface TournamentInput {
  name: string;
  category?: TournamentCategory;
  organizer?: string;
  gameId: string;
  gameNameOverride?: string;
  date: string;
  startTime?: string;
  description?: string;
  status: TournamentStatus;
  visibility?: TournamentVisibility;
}

export function createTournament(
  db: EsportsDatabase,
  input: TournamentInput
): { db: EsportsDatabase; tournament: Tournament } {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Turnuva adı zorunludur.');
  }
  if (!input.date) {
    throw new Error('Turnuva tarihi zorunludur.');
  }

  const game = db.games.find((g) => g.id === input.gameId);
  if (!game && !input.gameNameOverride) {
    throw new Error('Geçerli bir oyun seçmelisiniz.');
  }

  const now = new Date().toISOString();
  const tournament: Tournament = {
    id: generateId('trn'),
    name,
    category: input.category || 'internal',
    gameId: game ? game.id : input.gameId,
    gameSnapshot: game
      ? {
          id: game.id,
          name: game.name,
          shortName: game.shortName,
          scoreLabel: game.scoreLabel,
          ratingLabel: game.ratingLabel,
        }
      : {
          id: input.gameId,
          name: input.gameNameOverride || 'Bilinmeyen Oyun',
        },
    date: input.date,
    startTime: input.startTime?.trim() || undefined,
    description: input.description?.trim() || undefined,
    status: input.status,
    visibility: input.visibility ?? 'private',
    generalNotes: '',
    participants: [],
    teams: [],
    matches: [],
    bracketRounds: [],
    organizer: input.category === 'external' ? input.organizer?.trim() || undefined : undefined,
    externalResults: [],
    createdAt: now,
    updatedAt: now,
  };

  return {
    db: { ...db, tournaments: [tournament, ...db.tournaments] },
    tournament,
  };
}

export function updateTournamentMeta(
  db: EsportsDatabase,
  tournamentId: string,
  input: TournamentInput
): EsportsDatabase {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Turnuva adı zorunludur.');
  }
  const game = db.games.find((g) => g.id === input.gameId);
  const now = new Date().toISOString();

  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      return {
        ...t,
        name,
        category: input.category || t.category || 'internal',
        organizer:
          (input.category || t.category) === 'external'
            ? input.organizer?.trim() || undefined
            : undefined,
        gameId: input.gameId,
        gameSnapshot: game
          ? {
              id: game.id,
              name: game.name,
              shortName: game.shortName,
              scoreLabel: game.scoreLabel,
              ratingLabel: game.ratingLabel,
            }
          : t.gameSnapshot,
        date: input.date,
        startTime: input.startTime?.trim() || undefined,
        description: input.description?.trim() || undefined,
        status: input.status,
        visibility: input.visibility ?? t.visibility,
        updatedAt: now,
      };
    }),
  };
}

export interface CloneTournamentOptions {
  newName: string;
  newDate: string;
  newStartTime?: string;
  copyParticipants: boolean;
  copyTeams: boolean;
  copyNotes: boolean;
}

export function cloneTournament(
  db: EsportsDatabase,
  sourceTournamentId: string,
  options: CloneTournamentOptions
): { db: EsportsDatabase; tournament: Tournament } {
  const source = db.tournaments.find((t) => t.id === sourceTournamentId);
  if (!source) {
    throw new Error('Kopyalanacak turnuva bulunamadı.');
  }
  const trimmedName = options.newName.trim();
  if (!trimmedName) {
    throw new Error('Yeni turnuva adı zorunludur.');
  }

  const now = new Date().toISOString();
  const participants: TournamentParticipant[] = options.copyParticipants
    ? source.participants.map((p) => {
        // Refresh from live pool if player still exists, else keep preserved snapshot
        const livePlayer = db.players.find((lp) => lp.id === p.playerId);
        return {
          id: generateId('part'),
          playerId: p.playerId,
          addedAt: now,
          playerSnapshot: livePlayer
            ? createPlayerSnapshotForTournament(livePlayer, source.gameId, source.gameSnapshot.name)
            : structuredClone(p.playerSnapshot),
        };
      })
    : [];

  const teams: TournamentTeam[] =
    options.copyParticipants && options.copyTeams
      ? source.teams.map((tm) => ({
          ...tm,
          id: generateId('team'),
          starters: [...tm.starters],
          substitutes: [...tm.substitutes],
          notes: options.copyNotes ? tm.notes : '',
          createdAt: now,
          updatedAt: now,
        }))
      : [];

  const cloned: Tournament = {
    id: generateId('trn'),
    name: trimmedName,
    gameId: source.gameId,
    gameSnapshot: { ...source.gameSnapshot },
    date: options.newDate || source.date,
    startTime: options.newStartTime?.trim() || source.startTime,
    description: source.description,
    status: 'planned',
    visibility: 'private',
    generalNotes: options.copyNotes ? source.generalNotes : '',
    participants,
    teams,
    matches: [],
    category: source.category || 'internal',
    bracketRounds: [],
    organizer: source.organizer,
    externalResults: [],
    createdAt: now,
    updatedAt: now,
  };

  return {
    db: { ...db, tournaments: [cloned, ...db.tournaments] },
    tournament: cloned,
  };
}

export function deleteTournament(db: EsportsDatabase, tournamentId: string): EsportsDatabase {
  return {
    ...db,
    tournaments: db.tournaments.filter((t) => t.id !== tournamentId),
  };
}

export function createSingleEliminationBracket(
  teamIds: string[],
  pairings: Array<[string | null, string | null]>,
  bestOf: BracketBestOf
): BracketMatch[] {
  if (teamIds.length < 2 || teamIds.length > 16) {
    throw new Error('Turnuva ağacı için 2 ile 16 arasında takım gereklidir.');
  }
  if (new Set(teamIds).size !== teamIds.length) {
    throw new Error('Bir takım turnuva ağacında birden fazla kez seçilemez.');
  }

  const capacity = 2 ** Math.ceil(Math.log2(teamIds.length));
  if (pairings.length !== capacity / 2) {
    throw new Error('Eşleşme sayısı turnuva ağacı formatıyla uyuşmuyor.');
  }
  const pairedTeamIds = pairings.flatMap(([team1Id, team2Id]) =>
    [team1Id, team2Id].filter((id): id is string => Boolean(id))
  );
  if (
    new Set(pairedTeamIds).size !== pairedTeamIds.length ||
    teamIds.some((id) => !pairedTeamIds.includes(id)) ||
    pairedTeamIds.some((id) => !teamIds.includes(id)) ||
    pairings.some(([team1Id, team2Id]) => !team1Id && !team2Id)
  ) {
    throw new Error('Her takım yalnızca bir eşleşmede yer almalıdır.');
  }

  const roundCount = Math.log2(capacity);
  const rounds: BracketMatch[][] = [];
  for (let roundIndex = 0; roundIndex < roundCount; roundIndex += 1) {
    const matchCount = capacity / 2 ** (roundIndex + 1);
    rounds.push(
      Array.from({ length: matchCount }, (_, matchOrder): BracketMatch => ({
        matchId: generateId('bracket'),
        roundIndex,
        matchOrder,
        team1Id: null,
        team2Id: null,
        bestOf,
        status: 'pending',
      }))
    );
  }

  rounds[0] = rounds[0].map((match, index) => {
    const [team1Id, team2Id] = pairings[index];
    const winnerId = team1Id && !team2Id ? team1Id : team2Id && !team1Id ? team2Id : undefined;
    return {
      ...match,
      team1Id,
      team2Id,
      winnerId,
      status: winnerId ? 'completed' : 'pending',
    };
  });
  advanceBracketRounds(rounds, 1);
  return rounds.flat();
}

export function createRandomBracketPairings(
  teamIds: string[],
  random: () => number = Math.random
): Array<[string | null, string | null]> {
  if (teamIds.length < 2 || teamIds.length > 16 || new Set(teamIds).size !== teamIds.length) {
    throw new Error('Kura için 2 ile 16 arasında benzersiz takım gereklidir.');
  }
  const shuffled = [...teamIds];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  const capacity = 2 ** Math.ceil(Math.log2(shuffled.length));
  const byeCount = capacity - shuffled.length;
  const pairings: Array<[string | null, string | null]> = [];

  // Place each BYE opposite a real team. Never create an empty first-round match.
  let cursor = 0;
  for (let index = 0; index < byeCount; index += 1) {
    pairings.push([shuffled[cursor++], null]);
  }
  while (cursor < shuffled.length) {
    pairings.push([shuffled[cursor++], shuffled[cursor++]]);
  }

  // Shuffle match positions as well so BYEs are not always grouped together.
  for (let index = pairings.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [pairings[index], pairings[swapIndex]] = [pairings[swapIndex], pairings[index]];
  }
  return pairings;
}

function advanceBracketRounds(rounds: BracketMatch[][], startRound: number): void {
  for (let roundIndex = startRound; roundIndex < rounds.length; roundIndex += 1) {
    const previousRound = rounds[roundIndex - 1];
    rounds[roundIndex] = rounds[roundIndex].map((match, matchOrder) => {
      const feederA = previousRound[matchOrder * 2];
      const feederB = previousRound[matchOrder * 2 + 1];
      const ready = feederA.status === 'completed' && feederB.status === 'completed';
      const team1Id = feederA.status === 'completed' ? feederA.winnerId || null : null;
      const team2Id = feederB.status === 'completed' ? feederB.winnerId || null : null;
      const winnerId = ready
        ? team1Id && !team2Id
          ? team1Id
          : team2Id && !team1Id
            ? team2Id
            : undefined
        : undefined;
      return {
        ...match,
        team1Id,
        team2Id,
        score1: undefined,
        score2: undefined,
        winnerId,
        status: winnerId ? 'completed' : 'pending',
      };
    });
  }
}

export function updateTournamentBracketScore(
  db: EsportsDatabase,
  tournamentId: string,
  matchId: string,
  score1: number,
  score2: number
): EsportsDatabase {
  if (!Number.isInteger(score1) || !Number.isInteger(score2) || score1 < 0 || score2 < 0) {
    throw new Error('Skorlar sıfır veya daha büyük tam sayı olmalıdır.');
  }
  if (score1 === score2) throw new Error('Eleme maçında beraberlik olamaz.');

  const tournament = db.tournaments.find((item) => item.id === tournamentId);
  if (!tournament || tournament.category !== 'internal') {
    throw new Error('İç saha turnuvası bulunamadı.');
  }
  const rounds: BracketMatch[][] = [];
  for (const match of tournament.bracketRounds) {
    (rounds[match.roundIndex] ||= []).push({ ...match });
  }
  const target = tournament.bracketRounds.find((match) => match.matchId === matchId);
  if (!target || !target.team1Id || !target.team2Id) {
    throw new Error('Skor girilecek maçta iki takım da belirlenmiş olmalıdır.');
  }
  const round = rounds[target.roundIndex];
  const updated = round.find((match) => match.matchId === matchId)!;
  updated.score1 = score1;
  updated.score2 = score2;
  updated.winnerId = score1 > score2 ? updated.team1Id! : updated.team2Id!;
  updated.status = 'completed';
  advanceBracketRounds(rounds, target.roundIndex + 1);
  const bracketRounds = rounds.flat();
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((item) =>
      item.id === tournamentId ? { ...item, bracketRounds, updatedAt: now } : item
    ),
  };
}

export function updateExternalTournamentTeam(
  db: EsportsDatabase,
  tournamentId: string,
  clubTeamId: string,
  included: boolean
): EsportsDatabase {
  const tournament = db.tournaments.find((item) => item.id === tournamentId);
  if (!tournament || tournament.category !== 'external') {
    throw new Error('Dış saha turnuvası bulunamadı.');
  }
  const team = db.clubTeams.find((item) => item.id === clubTeamId);
  if (included && (!team || team.gameId !== tournament.gameId)) {
    throw new Error('Yalnızca aynı oyundaki kulüp takımları eklenebilir.');
  }
  const results = tournament.externalResults || [];
  const exists = results.some((result) => result.teamId === clubTeamId);
  if (included === exists) return db;
  const externalResults: TournamentExternalResult[] = included
    ? [...results, { teamId: clubTeamId, placement: '', notes: '' }]
    : results.filter((result) => result.teamId !== clubTeamId);
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((item) =>
      item.id === tournamentId ? { ...item, externalResults, updatedAt: now } : item
    ),
  };
}

export function updateExternalTournamentResult(
  db: EsportsDatabase,
  tournamentId: string,
  teamId: string,
  updates: Partial<Pick<TournamentExternalResult, 'placement' | 'notes'>>
): EsportsDatabase {
  const tournament = db.tournaments.find((item) => item.id === tournamentId);
  if (!tournament || tournament.category !== 'external') {
    throw new Error('Dış saha turnuvası bulunamadı.');
  }
  if (!(tournament.externalResults || []).some((result) => result.teamId === teamId)) {
    throw new Error('Bu takım dış saha turnuvasına eklenmemiş.');
  }
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((item) =>
      item.id === tournamentId
        ? {
            ...item,
            externalResults: item.externalResults.map((result) =>
              result.teamId === teamId ? { ...result, ...updates } : result
            ),
            updatedAt: now,
          }
        : item
    ),
  };
}

// ---------- PARTICIPANT OPERATIONS ----------

export function addParticipantsToTournament(
  db: EsportsDatabase,
  tournamentId: string,
  playerIds: string[]
): EsportsDatabase {
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      const existingPlayerIds = new Set(t.participants.map((p) => p.playerId));
      const newParticipants: TournamentParticipant[] = [];

      for (const playerId of playerIds) {
        if (existingPlayerIds.has(playerId)) continue;
        const player = db.players.find((pl) => pl.id === playerId);
        if (!player) continue;
        existingPlayerIds.add(playerId);
        newParticipants.push({
          id: generateId('part'),
          playerId: player.id,
          addedAt: now,
          playerSnapshot: createPlayerSnapshotForTournament(
            player,
            t.gameId,
            t.gameSnapshot.name
          ),
        });
      }

      if (newParticipants.length === 0) return t;
      return {
        ...t,
        participants: [...t.participants, ...newParticipants],
        updatedAt: now,
      };
    }),
  };
}

export function removeParticipantFromTournament(
  db: EsportsDatabase,
  tournamentId: string,
  playerId: string
): EsportsDatabase {
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      return {
        ...t,
        participants: t.participants.filter((p) => p.playerId !== playerId),
        teams: t.teams.map((team) => ({
          ...team,
          starters: team.starters.filter((id) => id !== playerId),
          substitutes: team.substitutes.filter((id) => id !== playerId),
          captainPlayerId:
            team.captainPlayerId === playerId ? undefined : team.captainPlayerId,
          updatedAt: now,
        })),
        updatedAt: now,
      };
    }),
  };
}

// ---------- TEAM OPERATIONS (MANUAL) ----------

export interface ClubTeamInput {
  name: string;
  tag?: string;
  gameId: string;
  captainId: string;
  playerIds: string[];
  substituteIds: string[];
}

function validateClubTeamInput(db: EsportsDatabase, input: ClubTeamInput): ClubTeamInput {
  const name = input.name.trim();
  if (!name) throw new Error('Takım adı zorunludur.');
  if (!db.games.some((game) => game.id === input.gameId)) {
    throw new Error('Takım için geçerli bir oyun seçilmelidir.');
  }
  if (input.playerIds.length === 0) {
    throw new Error('Takımda en az bir as kadro oyuncusu bulunmalıdır.');
  }
  if (new Set(input.playerIds).size !== input.playerIds.length) {
    throw new Error('Bir oyuncu as kadroya birden fazla kez eklenemez.');
  }
  if (new Set(input.substituteIds).size !== input.substituteIds.length) {
    throw new Error('Bir oyuncu yedek kadroya birden fazla kez eklenemez.');
  }
  if (input.substituteIds.some((id) => input.playerIds.includes(id))) {
    throw new Error('Bir oyuncu hem as kadroda hem yedeklerde bulunamaz.');
  }
  if (!input.captainId || !input.playerIds.includes(input.captainId)) {
    throw new Error('Takım kaptanı as kadrodan seçilmelidir.');
  }

  for (const playerId of [...input.playerIds, ...input.substituteIds]) {
    const player = db.players.find((item) => item.id === playerId);
    if (!player) throw new Error('Seçilen oyunculardan biri artık oyuncu havuzunda bulunmuyor.');
    if (!player.gameProfiles.some((profile) => profile.gameId === input.gameId)) {
      throw new Error('Takım oyuncularının seçilen oyuna ait oyun profili bulunmalıdır.');
    }
  }

  return {
    ...input,
    name,
    tag: input.tag?.trim() || undefined,
    playerIds: [...input.playerIds],
    substituteIds: [...input.substituteIds],
  };
}

export function createClubTeam(
  db: EsportsDatabase,
  input: ClubTeamInput
): { db: EsportsDatabase; team: ClubTeam } {
  const validInput = validateClubTeamInput(db, input);
  const now = new Date().toISOString();
  const team: ClubTeam = {
    id: generateId('club-team'),
    ...validInput,
    createdAt: now,
    updatedAt: now,
  };
  return { db: { ...db, clubTeams: [...db.clubTeams, team] }, team };
}

export function updateClubTeam(
  db: EsportsDatabase,
  teamId: string,
  input: ClubTeamInput
): EsportsDatabase {
  const existing = db.clubTeams.find((team) => team.id === teamId);
  if (!existing) throw new Error('Düzenlenecek kulüp takımı bulunamadı.');
  const validInput = validateClubTeamInput(db, input);
  const now = new Date().toISOString();
  return {
    ...db,
    clubTeams: db.clubTeams.map((team) =>
      team.id === teamId
        ? { ...team, ...validInput, updatedAt: now }
        : team
    ),
  };
}

export function deleteClubTeam(db: EsportsDatabase, teamId: string): EsportsDatabase {
  return {
    ...db,
    clubTeams: db.clubTeams.filter((team) => team.id !== teamId),
  };
}

export function importClubTeamToTournament(
  db: EsportsDatabase,
  tournamentId: string,
  clubTeamId: string
): EsportsDatabase {
  const tournament = db.tournaments.find((item) => item.id === tournamentId);
  if (!tournament) throw new Error('Turnuva bulunamadı.');
  const clubTeam = db.clubTeams.find((team) => team.id === clubTeamId);
  if (!clubTeam) throw new Error('Aktarılacak kulüp takımı bulunamadı.');
  if (tournament.gameId !== clubTeam.gameId) {
    throw new Error('Farklı oyuna ait takımlar bu turnuvaya aktarılamaz.');
  }
  if (tournament.teams.some((team) => team.clubTeamId === clubTeam.id)) {
    throw new Error('Bu kulüp takımı turnuvada zaten mevcut.');
  }

  const playerIds = [...clubTeam.playerIds, ...clubTeam.substituteIds];
  if (
    new Set(playerIds).size !== playerIds.length ||
    !clubTeam.playerIds.includes(clubTeam.captainId)
  ) {
    throw new Error('Kulüp takımının kadro bilgileri geçersiz.');
  }

  const assignedPlayerIds = new Set(
    tournament.teams.flatMap((team) => [...team.starters, ...team.substitutes])
  );
  if (playerIds.some((id) => assignedPlayerIds.has(id))) {
    throw new Error('Oyunculardan biri turnuvada başka bir takıma atanmış durumda.');
  }

  const participantPlayerIds = new Set(tournament.participants.map((participant) => participant.playerId));
  const newParticipants: TournamentParticipant[] = [];
  for (const playerId of playerIds) {
    const player = db.players.find((item) => item.id === playerId);
    if (!player || !player.gameProfiles.some((profile) => profile.gameId === tournament.gameId)) {
      throw new Error('Aktarılan oyuncuların tamamında turnuva oyununa ait profil bulunmalıdır.');
    }
    if (!participantPlayerIds.has(playerId)) {
      newParticipants.push({
        id: generateId('part'),
        playerId,
        addedAt: new Date().toISOString(),
        playerSnapshot: createPlayerSnapshotForTournament(
          player,
          tournament.gameId,
          tournament.gameSnapshot.name
        ),
      });
    }
  }

  const now = new Date().toISOString();
  const importedTeam: TournamentTeam = {
    id: generateId('team'),
    clubTeamId: clubTeam.id,
    name: clubTeam.name,
    description: clubTeam.tag,
    starters: [...clubTeam.playerIds],
    substitutes: [...clubTeam.substituteIds],
    captainPlayerId: clubTeam.captainId,
    notes: '',
    createdAt: now,
    updatedAt: now,
  };

  return {
    ...db,
    tournaments: db.tournaments.map((item) =>
      item.id === tournament.id
        ? {
            ...item,
            participants: [...item.participants, ...newParticipants],
            teams: [...item.teams, importedTeam],
            updatedAt: now,
          }
        : item
    ),
  };
}

export function createTeamInTournament(
  db: EsportsDatabase,
  tournamentId: string,
  name: string,
  description?: string
): { db: EsportsDatabase; team: TournamentTeam } {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error('Takım adı zorunludur.');
  }

  const now = new Date().toISOString();
  const team: TournamentTeam = {
    id: generateId('team'),
    name: trimmedName,
    description: description?.trim() || undefined,
    starters: [],
    substitutes: [],
    captainPlayerId: undefined,
    notes: '',
    createdAt: now,
    updatedAt: now,
  };

  const nextDb: EsportsDatabase = {
    ...db,
    tournaments: db.tournaments.map((t) =>
      t.id === tournamentId
        ? { ...t, teams: [...t.teams, team], updatedAt: now }
        : t
    ),
  };

  return { db: nextDb, team };
}

export interface TournamentTeamDistributionInput {
  name: string;
  starters: string[];
  substitutes: string[];
}

export function replaceTournamentTeamsWithDistribution(
  db: EsportsDatabase,
  tournamentId: string,
  teamInputs: TournamentTeamDistributionInput[]
): EsportsDatabase {
  const tournament = db.tournaments.find((item) => item.id === tournamentId);
  if (!tournament) throw new Error('Turnuva bulunamadı.');
  if (teamInputs.length === 0) throw new Error('En az bir takım oluşturulmalıdır.');

  const participantIds = new Set(tournament.participants.map((participant) => participant.playerId));
  const assignedIds = teamInputs.flatMap((team) => [...team.starters, ...team.substitutes]);
  if (
    assignedIds.length !== participantIds.size ||
    new Set(assignedIds).size !== assignedIds.length ||
    assignedIds.some((playerId) => !participantIds.has(playerId))
  ) {
    throw new Error('Dağıtım turnuva katılımcılarını eksiksiz ve tekrarsız içermelidir.');
  }

  const teamSizes = teamInputs.map((team) => team.starters.length + team.substitutes.length);
  if (Math.max(...teamSizes) - Math.min(...teamSizes) > 1) {
    throw new Error('Takımlardaki oyuncu sayısı farkı en fazla 1 olmalıdır.');
  }
  if (teamInputs.some((team) => !team.name.trim())) {
    throw new Error('Takım adları boş bırakılamaz.');
  }

  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((item) => {
      if (item.id !== tournamentId) return item;
      const teams: TournamentTeam[] = teamInputs.map((input, index) => {
        const existing = item.teams[index];
        const captainPlayerId =
          existing?.captainPlayerId && input.starters.includes(existing.captainPlayerId)
            ? existing.captainPlayerId
            : undefined;
        return {
          id: existing?.id || generateId('team'),
          name: input.name.trim(),
          description: existing?.description,
          starters: [...input.starters],
          substitutes: [...input.substitutes],
          captainPlayerId,
          notes: existing?.notes || '',
          createdAt: existing?.createdAt || now,
          updatedAt: now,
        };
      });
      const teamNames = new Map(teams.map((team) => [team.id, team.name]));
      return {
        ...item,
        teams,
        matches: item.matches.map((match) => ({
          ...match,
          teamASnapshotName: teamNames.get(match.teamAId) || match.teamASnapshotName,
          teamBSnapshotName: teamNames.get(match.teamBId) || match.teamBSnapshotName,
        })),
        updatedAt: now,
      };
    }),
  };
}

export function updateTeamDetails(
  db: EsportsDatabase,
  tournamentId: string,
  teamId: string,
  name: string,
  description?: string
): EsportsDatabase {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error('Takım adı boş bırakılamaz.');
  }
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      return {
        ...t,
        teams: t.teams.map((tm) =>
          tm.id === teamId
            ? {
                ...tm,
                name: trimmedName,
                description: description?.trim() || undefined,
                updatedAt: now,
              }
            : tm
        ),
        matches: t.matches.map((m) => ({
          ...m,
          teamASnapshotName: m.teamAId === teamId ? trimmedName : m.teamASnapshotName,
          teamBSnapshotName: m.teamBId === teamId ? trimmedName : m.teamBSnapshotName,
        })),
        updatedAt: now,
      };
    }),
  };
}

export function deleteTeamFromTournament(
  db: EsportsDatabase,
  tournamentId: string,
  teamId: string
): EsportsDatabase {
  // Players in the team are NOT removed from tournament participants — they return to the unassigned participant pool!
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      return {
        ...t,
        teams: t.teams.filter((tm) => tm.id !== teamId),
        updatedAt: now,
      };
    }),
  };
}

/**
 * Assigns or moves a player into a specific team & role (starter or substitute).
 * - If the player is not yet a tournament participant, adds them from central pool automatically.
 * - Automatically removes the player from any other team or role in the same tournament (1-team-per-player invariant).
 * - Automatically clears captaincy if the player was captain of a previous team or moved out of starters.
 */
export function assignPlayerToTeam(
  db: EsportsDatabase,
  tournamentId: string,
  teamId: string,
  playerId: string,
  role: TeamRoleType,
  targetIndex?: number
): EsportsDatabase {
  let workingDb = db;
  const targetTournament = workingDb.tournaments.find((t) => t.id === tournamentId);
  if (!targetTournament) return db;

  const isAlreadyParticipant = targetTournament.participants.some(
    (p) => p.playerId === playerId
  );
  if (!isAlreadyParticipant) {
    workingDb = addParticipantsToTournament(workingDb, tournamentId, [playerId]);
  }

  const insertIntoList = (list: string[], existingIdx: number): string[] => {
    if (targetIndex === undefined || Number.isNaN(targetIndex)) {
      return [...list, playerId];
    }
    let idx = targetIndex;
    if (existingIdx !== -1 && targetIndex > existingIdx) {
      idx = targetIndex - 1;
    }
    const clamped = Math.max(0, Math.min(idx, list.length));
    const next = [...list];
    next.splice(clamped, 0, playerId);
    return next;
  };

  const now = new Date().toISOString();
  return {
    ...workingDb,
    tournaments: workingDb.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      const teamExists = t.teams.some((tm) => tm.id === teamId);
      if (!teamExists) return t;

      const updatedTeams = t.teams.map((tm) => {
        const currentRoleList = role === 'starter' ? tm.starters : tm.substitutes;
        const existingIdx = currentRoleList.indexOf(playerId);
        const filteredStarters = tm.starters.filter((id) => id !== playerId);
        const filteredSubstitutes = tm.substitutes.filter((id) => id !== playerId);
        let nextCaptain = tm.captainPlayerId;

        if (tm.id !== teamId) {
          if (nextCaptain === playerId) {
            nextCaptain = undefined;
          }
          return {
            ...tm,
            starters: filteredStarters,
            substitutes: filteredSubstitutes,
            captainPlayerId: nextCaptain,
            updatedAt: now,
          };
        }

        // Target team
        const nextStarters =
          role === 'starter'
            ? insertIntoList(filteredStarters, existingIdx)
            : filteredStarters;
        const nextSubstitutes =
          role === 'substitute'
            ? insertIntoList(filteredSubstitutes, existingIdx)
            : filteredSubstitutes;

        if (role === 'substitute' && nextCaptain === playerId) {
          nextCaptain = undefined;
        }

        return {
          ...tm,
          starters: nextStarters,
          substitutes: nextSubstitutes,
          captainPlayerId: nextCaptain,
          updatedAt: now,
        };
      });

      return {
        ...t,
        teams: updatedTeams,
        updatedAt: now,
      };
    }),
  };
}

export function removePlayerFromTeam(
  db: EsportsDatabase,
  tournamentId: string,
  teamId: string,
  playerId: string
): EsportsDatabase {
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      return {
        ...t,
        teams: t.teams.map((tm) => {
          if (tm.id !== teamId) return tm;
          return {
            ...tm,
            starters: tm.starters.filter((id) => id !== playerId),
            substitutes: tm.substitutes.filter((id) => id !== playerId),
            captainPlayerId:
              tm.captainPlayerId === playerId ? undefined : tm.captainPlayerId,
            updatedAt: now,
          };
        }),
        updatedAt: now,
      };
    }),
  };
}

export function setTeamCaptain(
  db: EsportsDatabase,
  tournamentId: string,
  teamId: string,
  captainPlayerId?: string
): EsportsDatabase {
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      return {
        ...t,
        teams: t.teams.map((tm) => {
          if (tm.id !== teamId) return tm;
          if (captainPlayerId && !tm.starters.includes(captainPlayerId)) {
            throw new Error('Kaptan yalnızca as oyuncular arasından seçilebilir.');
          }
          return {
            ...tm,
            captainPlayerId,
            updatedAt: now,
          };
        }),
        updatedAt: now,
      };
    }),
  };
}

// ---------- NOTES OPERATIONS ----------

export function updateTournamentGeneralNotes(
  db: EsportsDatabase,
  tournamentId: string,
  generalNotes: string
): EsportsDatabase {
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) =>
      t.id === tournamentId ? { ...t, generalNotes, updatedAt: now } : t
    ),
  };
}

export function updateTeamNotes(
  db: EsportsDatabase,
  tournamentId: string,
  teamId: string,
  notes: string
): EsportsDatabase {
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;
      return {
        ...t,
        teams: t.teams.map((tm) =>
          tm.id === teamId ? { ...tm, notes, updatedAt: now } : tm
        ),
        updatedAt: now,
      };
    }),
  };
}

// ---------- FIXTURES & MATCHES OPERATIONS ----------

export interface MatchInput {
  roundLabel?: string;
  teamAId: string;
  teamBId: string;
  matchDate?: string;
  matchTime?: string;
  scoreA?: number | null;
  scoreB?: number | null;
  status: MatchStatus;
  notes?: string;
}

export function createRoundRobinFixtures(
  teamIds: string[],
  format: 'single' | 'double' = 'single'
): MatchInput[] {
  if (teamIds.length < 2) {
    throw new Error('Lig fikstürü oluşturmak için en az 2 takım gereklidir.');
  }
  if (new Set(teamIds).size !== teamIds.length) {
    throw new Error('Lig fikstüründe takım kimlikleri benzersiz olmalıdır.');
  }

  const rotation: Array<string | null> = [...teamIds];
  if (rotation.length % 2 !== 0) rotation.push(null);

  const roundCount = rotation.length - 1;
  const matchesPerRound = rotation.length / 2;
  const firstLeg: MatchInput[] = [];

  for (let roundIndex = 0; roundIndex < roundCount; roundIndex += 1) {
    for (let pairIndex = 0; pairIndex < matchesPerRound; pairIndex += 1) {
      const first = rotation[pairIndex];
      const second = rotation[rotation.length - 1 - pairIndex];
      if (!first || !second) continue;

      const swapHomeAway = (roundIndex + pairIndex) % 2 === 1;
      firstLeg.push({
        roundLabel: `${roundIndex + 1}. Hafta`,
        teamAId: swapHomeAway ? second : first,
        teamBId: swapHomeAway ? first : second,
        status: 'scheduled',
      });
    }

    const last = rotation.pop();
    if (last !== undefined) rotation.splice(1, 0, last);
  }

  if (format === 'single') return firstLeg;
  return [
    ...firstLeg,
    ...firstLeg.map((match) => ({
      ...match,
      roundLabel: `${Number.parseInt(match.roundLabel || '0', 10) + roundCount}. Hafta`,
      teamAId: match.teamBId,
      teamBId: match.teamAId,
    })),
  ];
}

export function upsertMatchInTournament(
  db: EsportsDatabase,
  tournamentId: string,
  input: MatchInput,
  existingMatchId?: string
): EsportsDatabase {
  if (!input.teamAId || !input.teamBId) {
    throw new Error('İki takım da seçilmelidir.');
  }
  if (input.teamAId === input.teamBId) {
    throw new Error('Bir takım kendi kendisiyle eşleştirilemez.');
  }

  const tournament = db.tournaments.find((t) => t.id === tournamentId);
  if (!tournament) {
    throw new Error('Turnuva bulunamadı.');
  }

  const teamA = tournament.teams.find((tm) => tm.id === input.teamAId);
  const teamB = tournament.teams.find((tm) => tm.id === input.teamBId);
  if (!teamA || !teamB) {
    throw new Error('Seçilen takımlar bu turnuvada bulunamadı.');
  }

  const normalizedScoreA =
    input.scoreA === undefined || input.scoreA === null || Number.isNaN(input.scoreA)
      ? null
      : Math.max(0, Math.floor(input.scoreA));
  const normalizedScoreB =
    input.scoreB === undefined || input.scoreB === null || Number.isNaN(input.scoreB)
      ? null
      : Math.max(0, Math.floor(input.scoreB));

  const now = new Date().toISOString();

  return {
    ...db,
    tournaments: db.tournaments.map((t) => {
      if (t.id !== tournamentId) return t;

      if (existingMatchId) {
        return {
          ...t,
          matches: t.matches.map((m) =>
            m.id === existingMatchId
              ? {
                  ...m,
                  roundLabel: input.roundLabel?.trim() || undefined,
                  teamAId: teamA.id,
                  teamBId: teamB.id,
                  teamASnapshotName: teamA.name,
                  teamBSnapshotName: teamB.name,
                  matchDate: input.matchDate || undefined,
                  matchTime: input.matchTime?.trim() || undefined,
                  scoreA: normalizedScoreA,
                  scoreB: normalizedScoreB,
                  status: input.status,
                  notes: input.notes?.trim() || undefined,
                  updatedAt: now,
                }
              : m
          ),
          updatedAt: now,
        };
      }

      const newMatch: TournamentMatch = {
        id: generateId('match'),
        roundLabel: input.roundLabel?.trim() || undefined,
        teamAId: teamA.id,
        teamBId: teamB.id,
        teamASnapshotName: teamA.name,
        teamBSnapshotName: teamB.name,
        matchDate: input.matchDate || undefined,
        matchTime: input.matchTime?.trim() || undefined,
        scoreA: normalizedScoreA,
        scoreB: normalizedScoreB,
        status: input.status,
        notes: input.notes?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };

      return {
        ...t,
        matches: [...t.matches, newMatch],
        updatedAt: now,
      };
    }),
  };
}

export function deleteMatchFromTournament(
  db: EsportsDatabase,
  tournamentId: string,
  matchId: string
): EsportsDatabase {
  const now = new Date().toISOString();
  return {
    ...db,
    tournaments: db.tournaments.map((t) =>
      t.id === tournamentId
        ? {
            ...t,
            matches: t.matches.filter((m) => m.id !== matchId),
            updatedAt: now,
          }
        : t
    ),
  };
}

export function calculateStandings(
  tournament: Tournament,
  settings: AppSettings
): TeamStandingRow[] {
  const map = new Map<string, TeamStandingRow>();

  for (const team of tournament.teams) {
    map.set(team.id, {
      teamId: team.id,
      teamName: team.name,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      scoreDiff: 0,
      points: 0,
    });
  }

  for (const match of tournament.matches) {
    if (match.status !== 'completed') continue;
    if (match.scoreA === null || match.scoreA === undefined) continue;
    if (match.scoreB === null || match.scoreB === undefined) continue;

    if (!map.has(match.teamAId)) {
      map.set(match.teamAId, {
        teamId: match.teamAId,
        teamName: `${match.teamASnapshotName} (Silindi)`,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        scoreFor: 0,
        scoreAgainst: 0,
        scoreDiff: 0,
        points: 0,
      });
    }
    if (!map.has(match.teamBId)) {
      map.set(match.teamBId, {
        teamId: match.teamBId,
        teamName: `${match.teamBSnapshotName} (Silindi)`,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        scoreFor: 0,
        scoreAgainst: 0,
        scoreDiff: 0,
        points: 0,
      });
    }

    const rowA = map.get(match.teamAId)!;
    const rowB = map.get(match.teamBId)!;

    rowA.played += 1;
    rowB.played += 1;
    rowA.scoreFor += match.scoreA;
    rowA.scoreAgainst += match.scoreB;
    rowB.scoreFor += match.scoreB;
    rowB.scoreAgainst += match.scoreA;

    if (match.scoreA > match.scoreB) {
      rowA.wins += 1;
      rowA.points += settings.defaultWinPoints;
      rowB.losses += 1;
      rowB.points += settings.defaultLossPoints;
    } else if (match.scoreB > match.scoreA) {
      rowB.wins += 1;
      rowB.points += settings.defaultWinPoints;
      rowA.losses += 1;
      rowA.points += settings.defaultLossPoints;
    } else {
      rowA.draws += 1;
      rowB.draws += 1;
      rowA.points += settings.defaultDrawPoints;
      rowB.points += settings.defaultDrawPoints;
    }
  }

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      scoreDiff: row.scoreFor - row.scoreAgainst,
    }))
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
      if (b.scoreFor !== a.scoreFor) return b.scoreFor - a.scoreFor;
      return a.teamName.localeCompare(b.teamName, 'tr');
    });
}
