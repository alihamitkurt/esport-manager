import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import App from '../App';
import { LocalStorageAdapter, STORAGE_KEY } from './storage';

const normalUser: User = {
  id: 'normal-user',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { role: 'admin' },
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00.000Z',
  email: 'player@example.com',
  email_confirmed_at: '2026-01-02T00:00:00.000Z',
};

const adminUser: User = {
  ...normalUser,
  id: 'admin-user',
  app_metadata: { role: 'admin', provider: 'email', providers: ['email'] },
  user_metadata: {},
  email: 'admin@example.com',
};

describe('authentication route guards (seeded user fixtures; no live Supabase)', () => {
  let root: Root | undefined;
  let container: HTMLDivElement | undefined;

  afterEach(async () => {
    if (root) {
      await act(async () => root?.unmount());
      root = undefined;
    }
    container?.remove();
    container = undefined;
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    vi.stubEnv('VITE_REQUIRE_EMAIL_VERIFICATION', 'false');
  });

  const renderAt = async (path: string, initialAuthUser?: User) => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.history.replaceState({}, '', path);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await Promise.all([
      import('../components/AdminLayout'),
      import('../components/PublicLayout'),
      import('../pages/AccountPages'),
      import('../pages/AuthPages'),
      import('../pages/DashboardPage'),
      import('../pages/PlayersPage'),
      import('../pages/ClubTeamsPage'),
      import('../pages/TournamentsPage'),
      import('../pages/GamesPage'),
      import('../pages/SettingsPage'),
    ]);
    await act(async () =>
      root?.render(
        <App
          initialAuthUser={initialAuthUser}
          storageAdapter={new LocalStorageAdapter(STORAGE_KEY)}
        />
      )
    );
    return container;
  };

  it('sends an unauthenticated admin request to login, never to the dashboard', async () => {
    const app = await renderAt('/admin/tournaments');
    expect(window.location.pathname).toBe('/login');
    expect(app.querySelector('h1')?.textContent).toBe('Tekrar hoş geldin');
    expect(app.querySelector('[aria-label="Yönetim menüsü"]')).toBeNull();
  });

  it('routes the legacy signup query to the dedicated register page', async () => {
    const app = await renderAt('/login?mode=signup');
    expect(window.location.pathname).toBe('/register');
    expect(app.querySelector('h1')?.textContent).toBe('Hesabını oluştur');
  });

  it('keeps a normal user out of admin even if user_metadata claims admin', async () => {
    const app = await renderAt('/admin', normalUser);
    expect(window.location.pathname).toBe('/profile');
    expect(app.querySelector('h1')?.textContent).toBe('Profilim');
    expect(app.querySelector('[aria-label="Yönetim menüsü"]')).toBeNull();
  });

  it('allows only a confirmed app_metadata admin to enter admin routes', async () => {
    const app = await renderAt('/admin/tournaments', adminUser);
    expect(window.location.pathname).toBe('/admin/tournaments');
    expect(app.querySelector('[aria-label="Yönetim menüsü"]')).not.toBeNull();
  });

  it('allows an unconfirmed normal user to enter their profile when verification is disabled', async () => {
    const unconfirmedPlayer = { ...normalUser, email_confirmed_at: undefined, confirmed_at: undefined };
    const app = await renderAt('/profile', unconfirmedPlayer);
    expect(window.location.pathname).toBe('/profile');
    expect(app.querySelector('h1')?.textContent).toBe('Profilim');
  });

  it('keeps admin role checks while email verification is disabled', async () => {
    const unconfirmedAdmin = { ...adminUser, email_confirmed_at: undefined, confirmed_at: undefined };
    const app = await renderAt('/admin', unconfirmedAdmin);
    expect(window.location.pathname).toBe('/admin');
    expect(app.querySelector('[aria-label="Yönetim menüsü"]')).not.toBeNull();
  });

  it('requires email confirmation before entering account or admin routes when enabled', async () => {
    vi.stubEnv('VITE_REQUIRE_EMAIL_VERIFICATION', 'true');
    const unconfirmedAdmin = { ...adminUser, email_confirmed_at: undefined, confirmed_at: undefined };
    const app = await renderAt('/admin', unconfirmedAdmin);
    expect(window.location.pathname).toBe('/verify-email');
    expect(app.textContent).toContain('E-postanı doğrula');
  });
});
