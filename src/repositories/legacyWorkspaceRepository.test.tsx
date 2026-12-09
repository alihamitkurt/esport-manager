import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EsportsProvider, useEsports } from '../context/EsportsContext';
import { createEmptyDatabase } from '../services/storage';
import {
  createLegacyWorkspace,
  loadLegacyWorkspace,
  saveLegacyWorkspace,
} from './legacyWorkspaceRepository';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: {
    from: vi.fn(),
    auth: {
      onAuthStateChange: vi.fn(),
      getSession: vi.fn(),
    },
  },
}));

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: supabaseMock,
}));

interface MockResult {
  data: unknown;
  error: { code?: string; message: string } | null;
}

function createQuery(results: MockResult[]) {
  const nextResult = () => results.shift() ?? { data: null, error: null };
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    upsert: vi.fn(),
    single: vi.fn(() => Promise.resolve(nextResult())),
    then: (onFulfilled: (result: MockResult) => unknown, onRejected?: (error: unknown) => unknown) =>
      Promise.resolve(nextResult()).then(onFulfilled, onRejected),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.upsert.mockReturnValue(query);
  return query;
}

function mockQuery(...results: MockResult[]) {
  const query = createQuery(results);
  supabaseMock.from.mockReturnValue(query);
  return query;
}

const adminUser: User = {
  id: 'admin-user',
  app_metadata: { role: 'admin', provider: 'email', providers: ['email'] },
  user_metadata: {},
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00.000Z',
  email: 'admin@example.com',
};

const regularUser: User = {
  ...adminUser,
  id: 'regular-user',
  app_metadata: { role: 'user', provider: 'email', providers: ['email'] },
};

function WorkspaceProbe() {
  const { db, databaseReady, workspaceError } = useEsports();
  return (
    <output data-testid="workspace">
      {JSON.stringify({ clubName: db.settings.clubName, databaseReady, workspaceError })}
    </output>
  );
}

async function renderProvider(user: User) {
  supabaseMock.auth.getSession.mockResolvedValue({
    data: { session: { user } },
    error: null,
  });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <EsportsProvider initialAuthUser={user}>
        <WorkspaceProbe />
      </EsportsProvider>
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return { container, root };
}

async function unmount(root: Root, container: HTMLDivElement) {
  await act(async () => root.unmount());
  container.remove();
}

describe('legacyWorkspaceRepository', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    supabaseMock.auth.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    supabaseMock.auth.getSession.mockResolvedValue({
      data: { session: { user: adminUser } },
      error: null,
    });
  });

  it('returns the selected workspace row', async () => {
    const workspace = {
      user_id: 'owner-1',
      club_name: 'Campus Arena',
      data: { schemaVersion: 1 },
    };
    const query = mockQuery({ data: workspace, error: null });

    await expect(loadLegacyWorkspace('owner-1')).resolves.toEqual(workspace);
    expect(supabaseMock.from).toHaveBeenCalledWith('club_workspaces');
    expect(query.select).toHaveBeenCalledWith('*');
    expect(query.eq).toHaveBeenCalledWith('user_id', 'owner-1');
    expect(query.single).toHaveBeenCalledOnce();
  });

  it('returns null when the workspace does not exist', async () => {
    mockQuery({ data: null, error: { code: 'PGRST116', message: 'No rows found' } });

    await expect(loadLegacyWorkspace('owner-1')).resolves.toBeNull();
  });

  it('propagates workspace SELECT errors', async () => {
    const error = { code: '42501', message: 'permission denied' };
    mockQuery({ data: null, error });

    await expect(loadLegacyWorkspace('owner-1')).rejects.toBe(error);
  });

  it('creates a workspace using the requested user ID and data', async () => {
    const database = createEmptyDatabase();
    const workspace = { user_id: 'owner-2', club_name: 'Arena', data: database };
    const query = mockQuery({ data: workspace, error: null });

    await expect(createLegacyWorkspace('owner-2', 'Arena', database)).resolves.toEqual(workspace);
    expect(query.upsert).toHaveBeenCalledWith(
      { user_id: 'owner-2', club_name: 'Arena', data: database },
      { onConflict: 'user_id' }
    );
    expect(query.select).toHaveBeenCalledWith('*');
    expect(query.single).toHaveBeenCalledOnce();
  });

  it('propagates workspace UPSERT errors', async () => {
    const error = { code: '42501', message: 'permission denied' };
    const database = createEmptyDatabase();
    mockQuery({ data: null, error });

    await expect(saveLegacyWorkspace('owner-3', database)).rejects.toBe(error);
  });

  it('saves the workspace data for the specified user', async () => {
    const database = createEmptyDatabase();
    const query = mockQuery({ data: null, error: null });

    await saveLegacyWorkspace('owner-4', database);

    expect(supabaseMock.from).toHaveBeenCalledWith('club_workspaces');
    expect(query.upsert).toHaveBeenCalledWith(
      {
        user_id: 'owner-4',
        club_name: database.settings.clubName,
        data: database,
      },
      { onConflict: 'user_id' }
    );
  });

  it('loads an admin workspace through the repository', async () => {
    const database = createEmptyDatabase();
    database.settings.clubName = 'Loaded Arena';
    const query = mockQuery({
      data: {
        user_id: adminUser.id,
        club_name: database.settings.clubName,
        data: database,
        updated_at: database.updatedAt,
      },
      error: null,
    });

    const { container, root } = await renderProvider(adminUser);
    try {
      expect(supabaseMock.from).toHaveBeenCalledWith('club_workspaces');
      expect(query.eq).toHaveBeenCalledWith('user_id', adminUser.id);
      expect(container.querySelector('[data-testid="workspace"]')?.textContent).toContain(
        '"clubName":"Loaded Arena","databaseReady":true'
      );
    } finally {
      await unmount(root, container);
    }
  });

  it('creates the default workspace when an admin has no existing workspace', async () => {
    const user: User = {
      ...adminUser,
      user_metadata: { club_name: 'Initial Arena' },
    };
    const query = mockQuery(
      { data: null, error: { code: 'PGRST116', message: 'No rows found' } },
      {
        data: {
          user_id: user.id,
          club_name: 'Initial Arena',
          data: createEmptyDatabase(),
        },
        error: null,
      }
    );

    const { container, root } = await renderProvider(user);
    try {
      expect(supabaseMock.from).toHaveBeenCalledTimes(2);
      expect(query.upsert).toHaveBeenCalledWith(
        {
          user_id: user.id,
          club_name: 'Initial Arena',
          data: expect.objectContaining({
            settings: expect.objectContaining({ clubName: 'Initial Arena' }),
          }),
        },
        { onConflict: 'user_id' }
      );
      expect(container.querySelector('[data-testid="workspace"]')?.textContent).toContain(
        '"clubName":"Initial Arena","databaseReady":true'
      );
    } finally {
      await unmount(root, container);
    }
  });

  it('does not load a workspace for a normal user', async () => {
    const { container, root } = await renderProvider(regularUser);
    try {
      expect(supabaseMock.from).not.toHaveBeenCalled();
      expect(container.querySelector('[data-testid="workspace"]')?.textContent).toContain(
        '"databaseReady":true,"workspaceError":""'
      );
    } finally {
      await unmount(root, container);
    }
  });
});
