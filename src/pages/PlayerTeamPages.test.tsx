import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getNotificationDestination, MyTeamDetailPage, MyTeamsPage, NotificationsPage } from './PlayerTeamPages';

const { repositoryMock } = vi.hoisted(() => ({
  repositoryMock: {
    createPlayerTeam: vi.fn(),
    createPlayerTeamId: vi.fn(),
    cancelPlayerTeamInvitation: vi.fn(),
    ensureMyPlayerIdentity: vi.fn(),
    getPlayerTeamErrorMessage: vi.fn(),
    getPrivateTeamLogoUrl: vi.fn(),
    invitePlayerToTeam: vi.fn(),
    listActiveTeamGames: vi.fn(),
    listMyNotifications: vi.fn(),
    listMyPlayerTeams: vi.fn(),
    listPendingTeamInvitations: vi.fn(),
    listPlayerTeamMembers: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    subscribeToMyNotifications: vi.fn(),
    NOTIFICATIONS_CHANGED_EVENT: 'esport-manager:notifications-changed',
    removePlayerFromTeam: vi.fn(),
    respondToTeamInvitation: vi.fn(),
    searchPlayerByCode: vi.fn(),
    transferPlayerTeamCaptain: vi.fn(),
    updatePlayerTeam: vi.fn(),
    uploadPrivateTeamLogo: vi.fn(),
  },
}));

vi.mock('../repositories/playerTeamRepository', () => ({
  ...repositoryMock,
}));

async function renderPage() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter
        initialEntries={['/profile?tab=teams']}
      >
        <MyTeamsPage />
      </MemoryRouter>
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return { container, root };
}

async function unmount(root: Root, container: HTMLDivElement) {
  await act(async () => root.unmount());
  container.remove();
}

describe('MyTeamsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    repositoryMock.subscribeToMyNotifications.mockResolvedValue(() => {});
    repositoryMock.ensureMyPlayerIdentity.mockResolvedValue({
      profile_id: 'player_1',
      player_code: 'CA-A1B2C3',
    });

    repositoryMock.listMyPlayerTeams.mockResolvedValue([]);
    repositoryMock.listActiveTeamGames.mockResolvedValue([{ id: 'game_1', name: 'Valorant' }]);
    repositoryMock.getPlayerTeamErrorMessage.mockImplementation((error: unknown) =>
      error && typeof error === 'object' && 'code' in error && error.code === 'PGRST202'
        ? 'Oyuncu takımları backend’i henüz hazır değil. Supabase projesine 0011 migration uygulanmadan bu özellik çalışmaz.'
        : 'İşlem tamamlanamadı.'
    );
  });

  it('shows an actionable empty state when the user has no teams', async () => {
    const { container, root } = await renderPage();
    try {
      expect(container.textContent).toContain('Henüz bir takımın yok');
      expect(container.textContent).toContain('Bir takım oluşturabilir');
      expect(container.querySelector('[role="alert"]')).toBeNull();
    } finally {
      await unmount(root, container);
    }
  });

  it('renders the user team data as links to the team detail page', async () => {
    repositoryMock.listMyPlayerTeams.mockResolvedValue([{
      team_id: 'team_0123456789abcdef0123456789abcdef',
      team_name: 'Campus Wolves',
      tag: 'CW',
      game_id: 'game_1',
      game_name: 'Valorant',
      description: 'Campus roster',
      logo_path: null,
      visibility: 'private',
      team_status: 'draft',
      membership_role: 'captain',
      roster_status: 'starter',
      membership_status: 'active',
      requested_at: '2026-01-01T00:00:00Z',
      joined_at: '2026-01-01T00:00:00Z',
    }]);
    const { container, root } = await renderPage();
    try {
      expect(container.textContent).toContain('Campus Wolves');
      expect(container.textContent).toContain('Kaptan');
      expect(container.querySelector(
        'a[href="/profile/teams/team_0123456789abcdef0123456789abcdef"]'
      )).not.toBeNull();
    } finally {
      await unmount(root, container);
    }
  });

  it('shows a backend-not-ready error instead of presenting it as an empty team list', async () => {
    repositoryMock.ensureMyPlayerIdentity.mockRejectedValue({
      code: 'PGRST202',
      message: 'function missing from schema cache',
    });
    const { container, root } = await renderPage();
    try {
      expect(container.textContent).toContain('0011 migration');
      expect(container.textContent).not.toContain('Henüz bir takımın yok');
      expect(container.querySelector('[role="alert"]')).not.toBeNull();
    } finally {
      await unmount(root, container);
    }
  });
});

function CurrentPath() {
  const location = useLocation();
  return <span data-testid="current-path">{location.pathname}</span>;
}

describe('MyTeamDetailPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    repositoryMock.ensureMyPlayerIdentity.mockResolvedValue({
      profile_id: 'player_owner',
      player_code: 'CA-A1B2C3',
    });
    repositoryMock.getPlayerTeamErrorMessage.mockReturnValue('İşlem tamamlanamadı.');
    repositoryMock.getPrivateTeamLogoUrl.mockResolvedValue('');
    repositoryMock.listMyPlayerTeams.mockResolvedValue([{
      team_id: 'team_0123456789abcdef0123456789abcdef',
      team_name: 'Campus Wolves',
      tag: 'CW',
      game_id: 'game_1',
      game_name: 'Valorant',
      description: '',
      logo_path: null,
      visibility: 'private',
      team_status: 'draft',
      membership_role: 'captain',
      roster_status: 'starter',
      membership_status: 'active',
      requested_at: '2026-01-01T00:00:00Z',
      joined_at: '2026-01-01T00:00:00Z',
    }]);
    repositoryMock.listPlayerTeamMembers.mockResolvedValue([{
      player_code: 'CA-A1B2C3',
      username: 'owner',
      nickname: 'Captain',
      role: 'captain',
      roster_status: 'starter',
      joined_at: '2026-01-01T00:00:00Z',
    }]);
  });

  it('shows outgoing invitation details and lets the captain cancel it', async () => {
    repositoryMock.listPendingTeamInvitations
      .mockResolvedValueOnce([{
        player_code: 'CA-D4E5F6',
        username: 'invitee',
        nickname: 'Guest Player',
        avatar_url: 'https://example.invalid/avatar.png',
        requested_at: '2026-03-01T10:00:00Z',
        status: 'invited',
      }])
      .mockResolvedValue([]);
    repositoryMock.cancelPlayerTeamInvitation.mockResolvedValue(undefined);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter
          initialEntries={['/profile/teams/team_0123456789abcdef0123456789abcdef']}
        >
          <Routes>
            <Route path="/profile/teams/:teamId" element={<MyTeamDetailPage />} />
          </Routes>
        </MemoryRouter>
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    try {
      expect(container.textContent).toContain('Guest Player');
      expect(container.textContent).toContain('@invitee');
      expect(container.textContent).toContain('CA-D4E5F6');
      expect(container.textContent).toContain('Bekliyor');

      const cancelButton = Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent?.includes('Daveti iptal et'));
      expect(cancelButton).toBeDefined();
      await act(async () => cancelButton?.click());
      const confirmButton = Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent?.includes('İptali onayla'));
      await act(async () => confirmButton?.click());

      expect(repositoryMock.cancelPlayerTeamInvitation).toHaveBeenCalledWith(
        'team_0123456789abcdef0123456789abcdef',
        'CA-D4E5F6'
      );
    } finally {
      await unmount(root, container);
    }
  });
});

describe('NotificationsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    repositoryMock.subscribeToMyNotifications.mockResolvedValue(() => {});
    repositoryMock.getPlayerTeamErrorMessage.mockReturnValue('İşlem tamamlanamadı.');
    repositoryMock.listMyNotifications.mockResolvedValue([{
      id: 'notification_1',
      type: 'team_invitation_accepted',
      title: 'Takım davetin kabul edildi',
      body: 'Oyuncu, takım davetini kabul etti.',
      payload: { team_id: 'team_0123456789abcdef0123456789abcdef' },
      read_at: null,
      created_at: '2026-03-01T10:00:00Z',
    }]);
    repositoryMock.markNotificationRead.mockResolvedValue('2026-03-01T11:00:00Z');
  });

  it('marks a notification read and opens its associated team', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter
          initialEntries={['/notifications']}
        >
          <NotificationsPage />
          <CurrentPath />
        </MemoryRouter>
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    try {
      const openButton = Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent?.includes('İlgili sayfayı aç'));
      expect(openButton).toBeDefined();
      await act(async () => openButton?.click());

      expect(repositoryMock.markNotificationRead).toHaveBeenCalledWith('notification_1');
      expect(container.querySelector('[data-testid="current-path"]')?.textContent)
        .toBe('/profile/teams/team_0123456789abcdef0123456789abcdef');
      expect(container.textContent).toContain('0 okunmamış bildirim');
    } finally {
      await unmount(root, container);
    }
  });
});


describe('notification destinations', () => {
  const notification = (type: string, payload: Record<string, unknown> = {}) => ({
    id: 'notification_1',
    type,
    title: 'Test bildirimi',
    body: null,
    payload,
    read_at: null,
    created_at: '2026-12-09T12:00:00.000Z',
  });

  it('opens the relevant area for friend, team, tournament and event notifications', () => {
    expect(getNotificationDestination(notification('friend_request'))).toBe('/friends');
    expect(getNotificationDestination(notification('team_invitation', { team_id: 'team/one' })))
      .toBe('/profile/teams/team%2Fone');
    expect(getNotificationDestination(notification('tournament_registration', { tournament_id: 'cup/one' })))
      .toBe('/tournaments/cup%2Fone');
    expect(getNotificationDestination(notification('event_published'))).toBe('/events');
  });

  it('does not treat unknown notification types as navigable links', () => {
    expect(getNotificationDestination(notification('system_announcement'))).toBeNull();
  });
});
