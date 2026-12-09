import {
  AppSettings,
  BackupPayload,
  EsportsDatabase,
  isTournamentStatus,
  ThemeId,
  Tournament,
} from '../types/esports';
import { APPLICATION_NAME } from '../constants/brand';

export const CURRENT_SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'esports_manager_db_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  clubName: 'ESPOR KULÜBÜ',
  clubSlogan: '',
  applicationName: APPLICATION_NAME,
  themeId: 'altin',
  profileImageDataUrl: '',
  defaultWinPoints: 3,
  defaultDrawPoints: 1,
  defaultLossPoints: 0,
};

const THEME_IDS: ThemeId[] = [
  'bordo',
  'kirmizi',
  'mavi',
  'lacivert',
  'mor',
  'yesil',
  'zumrut',
  'turuncu',
  'altin',
  'gri',
];

export function createEmptyDatabase(): EsportsDatabase {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS },
    games: [],
    players: [],
    tournaments: [],
    invalidTournaments: [],
    clubTeams: [],
  };
}

export interface StorageAdapter {
  load(): EsportsDatabase;
  save(db: EsportsDatabase): void;
  clear(): void;
  replaceWithEmptyDatabase?(): void;
}

export class StorageLoadError extends Error {
  constructor(
    message: string,
    readonly rawData?: string,
    readonly originalError?: unknown
  ) {
    super(message);
    this.name = 'StorageLoadError';
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasRequiredStrings(
  value: Record<string, unknown>,
  requiredFields: string[],
  optionalFields: string[] = []
): boolean {
  return (
    requiredFields.every((field) => typeof value[field] === 'string') &&
    optionalFields.every(
      (field) => value[field] === undefined || typeof value[field] === 'string'
    )
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isArrayOf(value: unknown, predicate: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(predicate);
}

function isCustomField(value: unknown): boolean {
  return (
    isObject(value) &&
    hasRequiredStrings(value, ['id', 'title', 'value'], ['note'])
  );
}

function isPlayerGameSnapshot(value: unknown): boolean {
  return (
    isObject(value) &&
    hasRequiredStrings(
      value,
      ['gameId', 'gameName', 'inGameName', 'rank'],
      [
        'division',
        'lpRrElo',
        'primaryRole',
        'secondaryRole',
        'customScore',
        'notes',
      ]
    )
  );
}

function isPlayerSnapshot(value: unknown): boolean {
  return (
    isObject(value) &&
    hasRequiredStrings(value, ['nickname'], ['realName', 'discord', 'generalNotes']) &&
    (value.gameProfile === undefined || isPlayerGameSnapshot(value.gameProfile)) &&
    isArrayOf(value.customFields, isCustomField)
  );
}

function isTournamentParticipant(value: unknown): boolean {
  return (
    isObject(value) &&
    hasRequiredStrings(value, ['id', 'playerId', 'addedAt']) &&
    isPlayerSnapshot(value.playerSnapshot)
  );
}

function isTournamentTeam(value: unknown): boolean {
  return (
    isObject(value) &&
    hasRequiredStrings(
      value,
      ['id', 'name', 'notes', 'createdAt', 'updatedAt'],
      ['clubTeamId', 'description', 'captainPlayerId']
    ) &&
    isStringArray(value.starters) &&
    isStringArray(value.substitutes)
  );
}

function isTournamentMatch(value: unknown): boolean {
  if (
    !isObject(value) ||
    !hasRequiredStrings(
      value,
      [
        'id',
        'teamAId',
        'teamBId',
        'teamASnapshotName',
        'teamBSnapshotName',
        'status',
        'createdAt',
        'updatedAt',
      ],
      ['roundLabel', 'matchDate', 'matchTime', 'notes']
    ) ||
    typeof value.status !== 'string' ||
    !['scheduled', 'live', 'completed', 'cancelled'].includes(value.status)
  ) {
    return false;
  }
  return ['scoreA', 'scoreB'].every(
    (field) =>
      value[field] === undefined ||
      value[field] === null ||
      (typeof value[field] === 'number' && Number.isFinite(value[field]))
  );
}

function isBracketMatch(value: unknown): boolean {
  return (
    isObject(value) &&
    hasRequiredStrings(value, ['matchId', 'bestOf', 'status'], ['winnerId']) &&
    typeof value.roundIndex === 'number' &&
    Number.isInteger(value.roundIndex) &&
    typeof value.matchOrder === 'number' &&
    Number.isInteger(value.matchOrder) &&
    (value.team1Id === null || typeof value.team1Id === 'string') &&
    (value.team2Id === null || typeof value.team2Id === 'string') &&
    typeof value.bestOf === 'string' &&
    ['Bo1', 'Bo3', 'Bo5'].includes(value.bestOf) &&
    typeof value.status === 'string' &&
    ['pending', 'completed'].includes(value.status) &&
    ['score1', 'score2'].every(
      (field) =>
        value[field] === undefined ||
        (typeof value[field] === 'number' && Number.isFinite(value[field]))
    )
  );
}

function isTournamentExternalResult(value: unknown): boolean {
  return (
    isObject(value) &&
    hasRequiredStrings(value, ['teamId', 'placement', 'notes'])
  );
}

function isValidTournamentRecord(value: Record<string, unknown>): boolean {
  const gameSnapshot = value.gameSnapshot;
  const requiredStringFields = [
    'id',
    'name',
    'gameId',
    'date',
    'generalNotes',
    'createdAt',
    'updatedAt',
  ];
  return (
    requiredStringFields.every((field) => typeof value[field] === 'string') &&
    isObject(gameSnapshot) &&
    hasRequiredStrings(gameSnapshot, ['id', 'name'], [
      'shortName',
      'scoreLabel',
      'ratingLabel',
    ]) &&
    isTournamentStatus(value.status) &&
    (value.startTime === undefined || typeof value.startTime === 'string') &&
    (value.description === undefined || typeof value.description === 'string') &&
    (value.organizer === undefined || typeof value.organizer === 'string') &&
    isArrayOf(value.participants ?? [], isTournamentParticipant) &&
    isArrayOf(value.teams ?? [], isTournamentTeam) &&
    isArrayOf(value.matches ?? [], isTournamentMatch) &&
    isArrayOf(value.bracketRounds ?? [], isBracketMatch) &&
    isArrayOf(value.externalResults ?? [], isTournamentExternalResult) &&
    (value.externalTournamentResults === undefined ||
      isArrayOf(value.externalTournamentResults, isTournamentExternalResult))
  );
}

export function normalizeDatabase(raw: unknown): EsportsDatabase {
  if (!isObject(raw)) {
    throw new Error('Geçersiz veritabanı formatı: Kök nesne bulunamadı.');
  }

  const settingsRaw = isObject(raw.settings) ? raw.settings : {};
  const savedThemeId =
    settingsRaw.themeId === 'bordo' || settingsRaw.themeId === 'kirmizi'
      ? 'altin'
      : THEME_IDS.find((id) => id === settingsRaw.themeId);
  const settings: AppSettings = {
    clubName:
      typeof settingsRaw.clubName === 'string' && settingsRaw.clubName.trim()
        ? settingsRaw.clubName
        : DEFAULT_SETTINGS.clubName,
    clubSlogan: typeof settingsRaw.clubSlogan === 'string' ? settingsRaw.clubSlogan : '',
    applicationName: APPLICATION_NAME,
    themeId: savedThemeId || DEFAULT_SETTINGS.themeId,
    profileImageDataUrl:
      typeof settingsRaw.profileImageDataUrl === 'string' &&
      /^data:image\/(?:png|jpeg|webp);base64,/i.test(settingsRaw.profileImageDataUrl) &&
      settingsRaw.profileImageDataUrl.length <= 1_500_000
        ? settingsRaw.profileImageDataUrl
        : DEFAULT_SETTINGS.profileImageDataUrl,
    defaultWinPoints:
      typeof settingsRaw.defaultWinPoints === 'number' && Number.isFinite(settingsRaw.defaultWinPoints)
        ? settingsRaw.defaultWinPoints
        : DEFAULT_SETTINGS.defaultWinPoints,
    defaultDrawPoints:
      typeof settingsRaw.defaultDrawPoints === 'number' && Number.isFinite(settingsRaw.defaultDrawPoints)
        ? settingsRaw.defaultDrawPoints
        : DEFAULT_SETTINGS.defaultDrawPoints,
    defaultLossPoints:
      typeof settingsRaw.defaultLossPoints === 'number' && Number.isFinite(settingsRaw.defaultLossPoints)
        ? settingsRaw.defaultLossPoints
        : DEFAULT_SETTINGS.defaultLossPoints,
  };

  if (!Array.isArray(raw.games) || !Array.isArray(raw.players) || !Array.isArray(raw.tournaments)) {
    throw new Error('Geçersiz veritabanı yapısı: games, players ve tournaments dizileri zorunludur.');
  }

  const invalidTournaments = Array.isArray(raw.invalidTournaments)
    ? [...raw.invalidTournaments]
    : [];
  if (raw.invalidTournaments !== undefined && !Array.isArray(raw.invalidTournaments)) {
    console.warn('Geçersiz turnuva kayıtları alanı bulundu; ham değer korundu.');
    invalidTournaments.push(raw.invalidTournaments);
  }
  const tournaments: Tournament[] = [];
  let defaultedVisibilityCount = 0;

  raw.tournaments.forEach((value, index) => {
    if (!isObject(value)) {
      console.warn(`Turnuva kaydı ${index} geçersiz; silinmeden invalidTournaments alanında korundu.`);
      invalidTournaments.push(value);
      return;
    }

    const tournamentArrays = [
      'participants',
      'teams',
      'matches',
      'bracketRounds',
      'externalResults',
    ];
    const malformedArray = tournamentArrays.find(
      (field) => value[field] !== undefined && !Array.isArray(value[field])
    );
    const invalidCategory =
      value.category !== undefined &&
      value.category !== 'internal' &&
      value.category !== 'external';

    if (!isValidTournamentRecord(value) || malformedArray || invalidCategory) {
      console.warn(
        `Turnuva kaydı ${index} desteklenmeyen veya bozuk alan içeriyor; ham kayıt silinmeden invalidTournaments alanında korundu.`
      );
      invalidTournaments.push(value);
      return;
    }

    const visibility =
      value.visibility === 'public' || value.visibility === 'private'
        ? value.visibility
        : 'private';
    if (value.visibility === undefined) defaultedVisibilityCount += 1;
    if (value.visibility !== undefined && visibility === 'private' && value.visibility !== 'private') {
      console.warn(
        `Turnuva "${value.id}" için geçersiz visibility bulundu; güvenli biçimde private kabul edildi.`
      );
    }

    tournaments.push({
      ...(value as unknown as Tournament),
      category: value.category === 'external' ? 'external' : 'internal',
      visibility,
      participants: Array.isArray(value.participants) ? value.participants : [],
      teams: Array.isArray(value.teams) ? value.teams : [],
      matches: Array.isArray(value.matches) ? value.matches : [],
      bracketRounds: Array.isArray(value.bracketRounds) ? value.bracketRounds : [],
      externalResults: Array.isArray(value.externalResults) ? value.externalResults : [],
    });
  });

  if (defaultedVisibilityCount > 0) {
    console.warn(
      `${defaultedVisibilityCount} eski turnuvada visibility bulunamadı; kayıtlar public yapılmadan private kabul edildi.`
    );
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    settings,
    games: raw.games,
    players: raw.players,
    tournaments,
    invalidTournaments,
    clubTeams: Array.isArray(raw.clubTeams) ? raw.clubTeams : [],
  };
}

export class LocalStorageAdapter implements StorageAdapter {
  private readonly key: string;
  private loadFailure: StorageLoadError | null = null;
  private hasCheckedExistingValue = false;

  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  load(): EsportsDatabase {
    let serialized: string | null;
    try {
      serialized = window.localStorage.getItem(this.key);
    } catch (error) {
      this.loadFailure = new StorageLoadError(
        'Tarayıcıdaki yerel veriye erişilemedi. Mevcut kayıt korunuyor.',
        undefined,
        error
      );
      this.hasCheckedExistingValue = true;
      throw this.loadFailure;
    }

    this.hasCheckedExistingValue = true;
    if (serialized === null) {
      this.loadFailure = null;
      return createEmptyDatabase();
    }

    try {
      const parsed: unknown = JSON.parse(serialized);
      const database = normalizeDatabase(parsed);
      this.loadFailure = null;
      return database;
    } catch (error) {
      this.loadFailure = new StorageLoadError(
        'Tarayıcıdaki kayıt okunamadı. Mevcut veri değiştirilmedi.',
        serialized,
        error
      );
      throw this.loadFailure;
    }
  }

  save(db: EsportsDatabase): void {
    if (this.loadFailure) {
      throw new StorageLoadError(
        'Önceki yerel kayıt okunamadığı için üzerine yazma engellendi.',
        this.loadFailure.rawData,
        this.loadFailure
      );
    }
    if (!this.hasCheckedExistingValue) this.load();

    const payload: EsportsDatabase = {
      ...db,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      settings: { ...db.settings, applicationName: APPLICATION_NAME },
    };
    window.localStorage.setItem(this.key, JSON.stringify(payload));
  }

  replaceWithEmptyDatabase(): void {
    const empty = createEmptyDatabase();
    const payload: EsportsDatabase = {
      ...empty,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      settings: { ...empty.settings, applicationName: APPLICATION_NAME },
    };
    window.localStorage.setItem(this.key, JSON.stringify(payload));
    this.loadFailure = null;
    this.hasCheckedExistingValue = true;
  }

  clear(): void {
    window.localStorage.removeItem(this.key);
    this.loadFailure = null;
    this.hasCheckedExistingValue = true;
  }
}

export interface DiskDatabaseResponse {
  database: EsportsDatabase;
  initialized: boolean;
}

let pendingDiskLoad: Promise<DiskDatabaseResponse> | null = null;

export function loadDiskDatabase(): Promise<DiskDatabaseResponse> {
  if (!pendingDiskLoad) {
    pendingDiskLoad = fetch('/api/db')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Yerel veritabanı okunamadı (HTTP ${response.status}).`);
        }
        const rawData = await response.text();
        let parsed: unknown;
        try {
          parsed = JSON.parse(rawData);
        } catch (error) {
          throw new StorageLoadError(
            'Diskteki veritabanı geçerli JSON değil. Ham kayıt korunuyor.',
            rawData,
            error
          );
        }
        let database: EsportsDatabase;
        try {
          database = normalizeDatabase(parsed);
        } catch (error) {
          throw new StorageLoadError(
            'Diskteki veritabanı doğrulanamadı. Ham kayıt korunuyor.',
            rawData,
            error
          );
        }
        return {
          database,
          initialized: response.headers.get('X-Database-Initialized') !== 'false',
        };
      })
      .finally(() => {
        pendingDiskLoad = null;
      });
  }
  return pendingDiskLoad;
}

export async function saveDiskDatabase(db: EsportsDatabase): Promise<void> {
  const response = await fetch('/api/db', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...db,
      settings: { ...db.settings, applicationName: APPLICATION_NAME },
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Yerel veritabanı kaydedilemedi (HTTP ${response.status}).`);
  }
}

function findLegacyDatabase(value: unknown): EsportsDatabase | null {
  const candidates = Array.isArray(value) ? [...value] : [value];
  if (isObject(value)) {
    candidates.push(value.data, value.database, value.db, ...Object.values(value));
  }

  for (const candidate of candidates) {
    try {
      return normalizeDatabase(
        typeof candidate === 'string' ? JSON.parse(candidate) : candidate
      );
    } catch {
      // Ignore unrelated browser storage values while searching for the legacy database.
    }
  }
  return null;
}

function readLegacyLocalStorage(): EsportsDatabase | null {
  for (const key of [STORAGE_KEY, ...Object.keys(window.localStorage).filter((item) => item !== STORAGE_KEY)]) {
    const value = window.localStorage.getItem(key);
    if (!value) continue;
    const database = findLegacyDatabase(value);
    if (database) return database;
  }
  return null;
}

function readIndexedDatabase(name: string): Promise<EsportsDatabase | null> {
  return new Promise((resolve) => {
    const request = window.indexedDB.open(name);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
    request.onsuccess = () => {
      const database = request.result;
      const stores = Array.from(database.objectStoreNames);
      if (stores.length === 0) {
        database.close();
        resolve(null);
        return;
      }

      const transaction = database.transaction(stores, 'readonly');
      const results: unknown[] = [];
      let remaining = stores.length;
      for (const storeName of stores) {
        const getAll = transaction.objectStore(storeName).getAll();
        getAll.onsuccess = () => {
          results.push(...getAll.result);
          remaining -= 1;
          if (remaining === 0) {
            database.close();
            resolve(findLegacyDatabase(results));
          }
        };
        getAll.onerror = () => {
          remaining -= 1;
          if (remaining === 0) {
            database.close();
            resolve(findLegacyDatabase(results));
          }
        };
      }
      transaction.onerror = () => {
        database.close();
        resolve(findLegacyDatabase(results));
      };
    };
  });
}

export async function loadLegacyDatabase(): Promise<EsportsDatabase | null> {
  const localStorageDatabase = readLegacyLocalStorage();
  if (localStorageDatabase) return localStorageDatabase;

  if (!window.indexedDB) return null;
  const factory = window.indexedDB as IDBFactory & {
    databases?: () => Promise<Array<{ name?: string }>>;
  };
  if (!factory.databases) return null;

  for (const entry of await factory.databases()) {
    if (!entry.name) continue;
    const database = await readIndexedDatabase(entry.name);
    if (database) return database;
  }
  return null;
}

export function createBackupPayload(db: EsportsDatabase): BackupPayload {
  return {
    app: 'esports-manager',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      ...db,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    },
  };
}

export function parseAndValidateBackup(jsonText: string): {
  database: EsportsDatabase;
  exportedAt?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON dosyası okunamadı. Dosya bozuk veya geçersiz JSON formatında.');
  }

  if (!isObject(parsed)) {
    throw new Error('Yedek dosyası geçersiz formatta.');
  }

  // Support both wrapped BackupPayload and raw EsportsDatabase JSON
  if (parsed.app === 'esports-manager' && isObject(parsed.data)) {
    const database = normalizeDatabase(parsed.data);
    return {
      database,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
    };
  }

  const database = normalizeDatabase(parsed);
  return { database };
}
