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
    rpc: vi.fn(),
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

describe('legacyWorkspaceRepository normalized storage', () => {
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

  it('loads the caller workspace through the normalized RPC', async () => {
    const workspace = {
      user_id: 'owner-1',
      club_name: 'Arena',
      data: { schemaVersion: 1 },
    };
    supabaseMock.rpc.mockResolvedValue({ data: [workspace], error: null });

    await expect(loadLegacyWorkspace('owner-1')).resolves.toEqual(workspace);
    expect(supabaseMock.rpc).toHaveBeenCalledWith('load_my_club_workspace');
  });

  it('returns null when no workspace exists', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: [], error: null });
    await expect(loadLegacyWorkspace('owner-1')).resolves.toBeNull();
  });

  it('rejects a workspace response belonging to another user', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: [{ user_id: 'another-user', club_name: 'Other', data: {} }],
      error: null,
    });
    await expect(loadLegacyWorkspace('owner-1')).rejects.toThrow(
      'Yüklenen kulüp çalışma alanı oturum sahibiyle eşleşmiyor.'
    );
  });

  it('propagates workspace read errors', async () => {
    const error = { code: '42501', message: 'permission denied' };
    supabaseMock.rpc.mockResolvedValue({ data: null, error });
    await expect(loadLegacyWorkspace('owner-1')).rejects.toBe(error);
  });

  it('creates a workspace and initializes its normalized tournament projection', async () => {
    const database = createEmptyDatabase();
    const workspace = { user_id: 'owner-2', club_name: 'Arena', data: database };
    supabaseMock.rpc
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { upserted: 0, skipped_conflicts: 0, archived: 0 }, error: null })
      .mockResolvedValueOnce({ data: [workspace], error: null });

    await expect(createLegacyWorkspace('owner-2', 'Arena', database)).resolves.toEqual(workspace);
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'save_my_club_workspace', {
      p_club_name: 'Arena',
      p_data: database,
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'sync_my_legacy_tournaments', {
      p_tournaments: database.tournaments,
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(3, 'load_my_club_workspace');
  });

  it('propagates normalized save errors', async () => {
    const error = { code: '42501', message: 'permission denied' };
    supabaseMock.rpc.mockResolvedValue({ data: null, error });
    await expect(saveLegacyWorkspace('owner-3', createEmptyDatabase())).rejects.toBe(error);
  });

  it('saves the legacy workspace and synchronizes its normalized tournament projection', async () => {
    const database = createEmptyDatabase();
    supabaseMock.rpc.mockResolvedValue({ data: null, error: null });

    await saveLegacyWorkspace('owner-4', database);

    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'save_my_club_workspace', {
      p_club_name: database.settings.clubName,
      p_data: database,
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'sync_my_legacy_tournaments', {
      p_tournaments: database.tournaments,
    });
  });


  it('reports tournament projection failures without hiding the saved workspace state', async () => {
    const database = createEmptyDatabase();
    supabaseMock.rpc
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'permission denied' } });

    await expect(saveLegacyWorkspace('owner-5', database)).rejects.toThrow(
      'Çalışma alanı kaydedildi ancak herkese açık turnuva verileri eşitlenemedi: permission denied'
    );
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'save_my_club_workspace', {
      p_club_name: database.settings.clubName,
      p_data: database,
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'sync_my_legacy_tournaments', {
      p_tournaments: database.tournaments,
    });
  });


  it('does not silently accept tournament ID conflicts', async () => {
    const database = createEmptyDatabase();
    supabaseMock.rpc
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { upserted: 0, skipped_conflicts: 1, archived: 0 }, error: null });

    await expect(saveLegacyWorkspace('owner-6', database)).rejects.toThrow(
      '1 turnuva başka bir kayıtla aynı kimliği kullandığı için eşitlenmedi; mevcut kayıt korunuyor.'
    );
  });

  it('loads an admin workspace through normalized records', async () => {
    const database = createEmptyDatabase();
    database.settings.clubName = 'Loaded Arena';
    supabaseMock.rpc.mockResolvedValue({
      data: [{
        user_id: adminUser.id,
        club_name: database.settings.clubName,
        data: database,
        updated_at: database.updatedAt,
      }],
      error: null,
    });

    const { container, root } = await renderProvider(adminUser);
    try {
      expect(supabaseMock.rpc).toHaveBeenCalledWith('load_my_club_workspace');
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
    const database = createEmptyDatabase();
    database.settings.clubName = 'Initial Arena';
    supabaseMock.rpc
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { upserted: 0, skipped_conflicts: 0, archived: 0 }, error: null })
      .mockResolvedValueOnce({
        data: [{
          user_id: user.id,
          club_name: 'Initial Arena',
          data: database,
        }],
        error: null,
      });

    const { container, root } = await renderProvider(user);
    try {
      expect(supabaseMock.rpc).toHaveBeenCalledTimes(4);
      expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'load_my_club_workspace');
      expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'save_my_club_workspace', {
        p_club_name: 'Initial Arena',
        p_data: expect.objectContaining({
          settings: expect.objectContaining({ clubName: 'Initial Arena' }),
        }),
      });
      expect(supabaseMock.rpc).toHaveBeenNthCalledWith(3, 'sync_my_legacy_tournaments', {
        p_tournaments: database.tournaments,
      });
      expect(supabaseMock.rpc).toHaveBeenNthCalledWith(4, 'load_my_club_workspace');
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
      expect(supabaseMock.rpc).not.toHaveBeenCalled();
      expect(container.querySelector('[data-testid="workspace"]')?.textContent).toContain(
        '"databaseReady":true,"workspaceError":""'
      );
    } finally {
      await unmount(root, container);
    }
  });
});
