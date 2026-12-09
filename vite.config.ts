import { copyFile, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { rejectNonLocalApiRequest } from './src/services/localApiSecurity';

const EMPTY_DATABASE = {
  schemaVersion: 1,
  updatedAt: new Date().toISOString(),
  settings: {
    clubName: 'ESPOR KULÜBÜ',
    clubSlogan: '',
    applicationName: 'ESPORTS MANAGER',
    themeId: 'bordo',
    profileImageDataUrl: '',
    defaultWinPoints: 3,
    defaultDrawPoints: 1,
    defaultLossPoints: 0,
  },
  games: [],
  players: [],
  tournaments: [],
  clubTeams: [],
};

function isValidDatabase(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const database = value as Record<string, unknown>;
  return (
    Array.isArray(database.games) &&
    Array.isArray(database.players) &&
    Array.isArray(database.tournaments)
  );
}

function createDiskDatabaseApi(server: ViteDevServer | PreviewServer): void {
  const dataDirectory = path.join(server.config.root, 'data');
  const databasePath = path.join(dataDirectory, 'esports-db.json');
  const temporaryPath = path.join(dataDirectory, 'esports-db.tmp.json');
  const backupDirectory = path.join(dataDirectory, 'backups');
  let initializePromise: Promise<boolean> | null = null;
  let createdDatabase = false;
  let writeQueue: Promise<void> = Promise.resolve();

  const ensureDatabase = (): Promise<boolean> => {
    if (!initializePromise) {
      initializePromise = (async () => {
        await mkdir(dataDirectory, { recursive: true });
        try {
          await readFile(databasePath);
          return false;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }

        await writeFile(temporaryPath, `${JSON.stringify(EMPTY_DATABASE, null, 2)}\n`, 'utf8');
        await rename(temporaryPath, databasePath);
        createdDatabase = true;
        return true;
      })();
    }
    return initializePromise;
  };

  const createBackup = async (): Promise<void> => {
    try {
      await readFile(databasePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }

    await mkdir(backupDirectory, { recursive: true });
    const now = new Date();
    const stamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-') + `-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    let backupName = `yedek-${stamp}.json`;
    let suffix = 1;
    while (true) {
      try {
        await readFile(path.join(backupDirectory, backupName));
        backupName = `yedek-${stamp}-${String(suffix++).padStart(2, '0')}.json`;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        break;
      }
    }
    await copyFile(databasePath, path.join(backupDirectory, backupName));

    const backups = (await readdir(backupDirectory))
      .filter((name) => /^yedek-\d{4}-\d{2}-\d{2}-\d{4}(?:-\d+)?\.json$/.test(name))
      .sort()
      .reverse();
    await Promise.all(
      backups.slice(10).map((name) => rm(path.join(backupDirectory, name)))
    );
  };

  server.middlewares.use('/api/db', (request, response) => {
    if (
      rejectNonLocalApiRequest(request.socket.remoteAddress, (statusCode, message) => {
        response.statusCode = statusCode;
        response.end(message);
      })
    ) return;

    if (request.method !== 'GET' && request.method !== 'POST' && request.method !== 'HEAD') {
      response.statusCode = 405;
      response.setHeader('Allow', 'GET, HEAD, POST');
      response.end('Method not allowed');
      return;
    }

    void (async () => {
      try {
        await ensureDatabase();
        if (request.method === 'HEAD') {
          response.statusCode = 204;
          response.end();
          return;
        }
        if (request.method === 'GET') {
          const contents = await readFile(databasePath, 'utf8');
          response.statusCode = 200;
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.setHeader('X-Database-Initialized', String(!createdDatabase));
          response.end(contents);
          return;
        }

        const chunks: Buffer[] = [];
        let bodySize = 0;
        for await (const chunk of request) {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          bodySize += buffer.length;
          if (bodySize > 100 * 1024 * 1024) {
            response.statusCode = 413;
            response.end('Database payload is too large');
            return;
          }
          chunks.push(buffer);
        }

        let database: unknown;
        try {
          database = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          response.statusCode = 400;
          response.end('Invalid JSON database payload');
          return;
        }
        if (!isValidDatabase(database)) {
          response.statusCode = 400;
          response.end('Database must include games, players, and tournaments arrays');
          return;
        }

        const operation = writeQueue.then(async () => {
          await createBackup();
          await writeFile(temporaryPath, `${JSON.stringify(database, null, 2)}\n`, 'utf8');
          try {
            await rename(temporaryPath, databasePath);
          } catch (error) {
            await rm(temporaryPath, { force: true });
            throw error;
          }
        });
        writeQueue = operation.catch(() => undefined);
        await operation;
        createdDatabase = false;
        response.statusCode = 200;
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end('{"ok":true}');
      } catch (error) {
        console.error('Disk veritabanı API hatası:', error);
        if (!response.headersSent) response.statusCode = 500;
        response.end('Disk veritabanı işlemi başarısız oldu');
      }
    })();

  });
}

const diskDatabasePlugin: Plugin = {
  name: 'esports-disk-database',
  configureServer(server) {
    createDiskDatabaseApi(server);
  },
  configurePreviewServer(server) {
    createDiskDatabaseApi(server);
  },
};

export default defineConfig({
  plugins: [diskDatabasePlugin, react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
