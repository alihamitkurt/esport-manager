import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { EMPTY_PLAYER_ACCOUNT_PROFILE } from '../types/accountProfile';
import { ProfileMenu } from './ProfileMenu';

const { repositoryMock } = vi.hoisted(() => ({
  repositoryMock: {
    countUnreadNotifications: vi.fn(),
    subscribeToMyNotifications: vi.fn(),
    NOTIFICATIONS_CHANGED_EVENT: 'campus-arena:notifications-changed',
  },
}));

vi.mock('../repositories/playerTeamRepository', () => repositoryMock);

describe('ProfileMenu', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.resetAllMocks();
  });

  it('groups account actions and closes on Escape or an outside click', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    repositoryMock.countUnreadNotifications.mockResolvedValue(3);
    repositoryMock.subscribeToMyNotifications.mockResolvedValue(() => {});
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <BrowserRouter>
          <ProfileMenu
            email="player@example.com"
            profile={{ ...EMPTY_PLAYER_ACCOUNT_PROFILE, username: 'player_one' }}
            onSignOut={vi.fn().mockResolvedValue(undefined)}
            canManageOrganization
          />
        </BrowserRouter>
      );
    });

    expect(container.querySelector('[aria-label="Bildirimler, 3 okunmamış"]')).not.toBeNull();
    expect(repositoryMock.subscribeToMyNotifications).toHaveBeenCalledTimes(1);
    const trigger = container.querySelector('button[aria-label="Profil menüsü"]') as HTMLButtonElement;
    await act(async () => trigger.click());
    expect(container.textContent).toContain('player@example.com');
    expect(container.textContent).toContain('Bildirimler3');
    expect(container.textContent).toContain('Profilim');
    expect(container.textContent).toContain('Takımlarım');
    expect(container.textContent).toContain('Turnuvalarım');
    expect(container.textContent).toContain('Organizasyon yönetimi');
    expect(container.textContent).toContain('Çıkış yap');

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(container.querySelector('[role="menu"]')).toBeNull();

    await act(async () => trigger.click());
    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    });
    expect(container.querySelector('[role="menu"]')).toBeNull();

    await act(async () => root.unmount());
  });

  it('refreshes the unread count after a notification is marked read', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    repositoryMock.subscribeToMyNotifications.mockResolvedValue(() => {});
    repositoryMock.countUnreadNotifications
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <BrowserRouter>
          <ProfileMenu
            email="player@example.com"
            profile={EMPTY_PLAYER_ACCOUNT_PROFILE}
            onSignOut={vi.fn().mockResolvedValue(undefined)}
            canManageOrganization={false}
          />
        </BrowserRouter>
      );
    });
    expect(container.querySelector('[aria-label="Bildirimler, 2 okunmamış"]')).not.toBeNull();

    const onRealtimeNotification = repositoryMock.subscribeToMyNotifications.mock.calls[0][0] as () => void;
    await act(async () => {
      onRealtimeNotification();
      await Promise.resolve();
    });
    expect(container.querySelector('[aria-label="Bildirimler, 1 okunmamış"]')).not.toBeNull();

    await act(async () => root.unmount());
  });
});
