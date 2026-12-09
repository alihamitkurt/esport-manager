export type PlayerStatus = 'active' | 'passive';
export const TOURNAMENT_STATUSES = [
  'draft',
  'planned',
  'registration_open',
  'registration_closed',
  'ongoing',
  'completed',
  'cancelled',
] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];
export type TournamentVisibility = 'public' | 'private';
export const TOURNAMENT_STATUS_LABELS: Record<TournamentStatus, string> = {
  draft: 'Taslak',
  planned: 'Planlandı',
  registration_open: 'Kayıt Açık',
  registration_closed: 'Kayıt Kapalı',
  ongoing: 'Devam Ediyor',
  completed: 'Tamamlandı',
  cancelled: 'İptal Edildi',
};

export function isTournamentStatus(value: unknown): value is TournamentStatus {
  return typeof value === 'string' && TOURNAMENT_STATUSES.some((status) => status === value);
}

export type TournamentCategory = 'internal' | 'external';
export type BracketBestOf = 'Bo1' | 'Bo3' | 'Bo5';
export type BracketMatchStatus = 'pending' | 'completed';
export type MatchStatus = 'scheduled' | 'live' | 'completed' | 'cancelled';
export type TeamRoleType = 'starter' | 'substitute';
export type ThemeId =
  | 'bordo'
  | 'kirmizi'
  | 'mavi'
  | 'lacivert'
  | 'mor'
  | 'yesil'
  | 'zumrut'
  | 'turuncu'
  | 'altin'
  | 'gri';

export interface Game {
  id: string;
  name: string;
  shortName?: string;
  ranks: string[];
  roles: string[];
  scoreLabel?: string;
  ratingLabel?: string;
  bannerImage?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlayerGameProfile {
  id: string;
  gameId: string;
  gameNameSnapshot: string;
  inGameName: string;
  rank: string;
  division?: string;
  lpRrElo?: string;
  primaryRole?: string;
  secondaryRole?: string;
  customScore?: string;
  notes?: string;
}

export interface PlayerCustomField {
  id: string;
  title: string;
  value: string;
  note?: string;
}

export interface Player {
  id: string;
  nickname: string;
  realName?: string;
  discord?: string;
  generalNotes?: string;
  status: PlayerStatus;
  gameProfiles: PlayerGameProfile[];
  customFields: PlayerCustomField[];
  createdAt: string;
  updatedAt: string;
}

export interface TournamentGameSnapshot {
  id: string;
  name: string;
  shortName?: string;
  scoreLabel?: string;
  ratingLabel?: string;
}

export interface TournamentPlayerGameSnapshot {
  gameId: string;
  gameName: string;
  inGameName: string;
  rank: string;
  division?: string;
  lpRrElo?: string;
  primaryRole?: string;
  secondaryRole?: string;
  customScore?: string;
  notes?: string;
}

export interface TournamentPlayerSnapshot {
  nickname: string;
  realName?: string;
  discord?: string;
  generalNotes?: string;
  gameProfile?: TournamentPlayerGameSnapshot;
  customFields: PlayerCustomField[];
}

export interface TournamentParticipant {
  id: string;
  playerId: string;
  addedAt: string;
  playerSnapshot: TournamentPlayerSnapshot;
}

export interface TournamentTeam {
  id: string;
  clubTeamId?: string;
  name: string;
  description?: string;
  starters: string[];
  substitutes: string[];
  captainPlayerId?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClubTeam {
  id: string;
  name: string;
  tag?: string;
  gameId: string;
  captainId: string;
  playerIds: string[];
  substituteIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TournamentMatch {
  id: string;
  roundLabel?: string;
  teamAId: string;
  teamBId: string;
  teamASnapshotName: string;
  teamBSnapshotName: string;
  matchDate?: string;
  matchTime?: string;
  scoreA?: number | null;
  scoreB?: number | null;
  status: MatchStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BracketMatch {
  matchId: string;
  roundIndex: number;
  matchOrder: number;
  team1Id: string | null;
  team2Id: string | null;
  score1?: number;
  score2?: number;
  winnerId?: string;
  bestOf: BracketBestOf;
  status: BracketMatchStatus;
}

export interface TournamentExternalResult {
  teamId: string;
  placement: string;
  notes: string;
}

export interface Tournament {
  id: string;
  name: string;
  category: TournamentCategory;
  visibility: TournamentVisibility;
  gameId: string;
  gameSnapshot: TournamentGameSnapshot;
  date: string;
  startTime?: string;
  description?: string;
  status: TournamentStatus;
  generalNotes: string;
  participants: TournamentParticipant[];
  teams: TournamentTeam[];
  matches: TournamentMatch[];
  bracketRounds: BracketMatch[];
  organizer?: string;
  externalResults: TournamentExternalResult[];
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  clubName: string;
  clubSlogan: string;
  applicationName: string;
  themeId: ThemeId;
  profileImageDataUrl: string;
  defaultWinPoints: number;
  defaultDrawPoints: number;
  defaultLossPoints: number;
}

export interface EsportsDatabase {
  schemaVersion: number;
  updatedAt: string;
  settings: AppSettings;
  games: Game[];
  players: Player[];
  tournaments: Tournament[];
  invalidTournaments?: unknown[];
  clubTeams: ClubTeam[];
}

export interface BackupPayload {
  app: 'esports-manager';
  schemaVersion: number;
  exportedAt: string;
  data: EsportsDatabase;
}

export interface TeamStandingRow {
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  scoreFor: number;
  scoreAgainst: number;
  scoreDiff: number;
  points: number;
}

export type AppSection =
  | 'dashboard'
  | 'players'
  | 'teams'
  | 'tournaments'
  | 'games'
  | 'organization'
  | 'settings';

export type TournamentTab =
  | 'overview'
  | 'participants'
  | 'teams'
  | 'bracket'
  | 'notes'
  | 'fixtures';
