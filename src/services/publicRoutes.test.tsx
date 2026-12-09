import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { LocalStorageAdapter, STORAGE_KEY } from './storage';

vi.mock('../repositories/playerTeamRepository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../repositories/playerTeamRepository')>();
  return {
    ...actual,
    subscribeToMyNotifications: vi.fn().mockResolvedValue(() => {}),
  };
});

describe('public platform routes', () => {
  let root: Root | undefined;
  let container: HTMLDivElement | undefined;

  afterEach(async () => {
    if (root) {
      await act(async () => root?.unmount());
      root = undefined;
    }
    container?.remove();
    container = undefined;
  });

  const renderAt = async (path: string) => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.history.replaceState({}, '', path);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await Promise.all([
      import('../components/PublicLayout'),
      import('../pages/PublicHomePage'),
      import('../pages/PublicPages'),
    ]);
    await act(async () =>
      root?.render(
        <App storageAdapter={new LocalStorageAdapter(STORAGE_KEY)} />
      )
    );
    return container;
  };

  it('renders the platform home and links to a real public route', async () => {
    const app = await renderAt('/');
    expect(app.textContent).toContain('E-sporda');
    expect(app.textContent).toContain('Hesap oluştur');
    expect(app.textContent).toContain('Topluluk verileri henüz yayınlanmadı');
    expect(app.querySelector('a[href="/login"]')?.textContent).toContain('Giriş yap');
    expect(app.querySelector('a[href="/register"]')?.textContent).toContain('Kayıt ol');
    expect(app.querySelector('a[href="/login?mode=signup"]')).toBeNull();

    const playersLink = app.querySelector('a[href="/players"]');
    expect(playersLink).toBeTruthy();
    await act(async () => playersLink?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    expect(window.location.pathname).toBe('/players');
    expect(app.textContent).toContain('Topluluklarda yer alan oyuncuların oyun profilleri');
  });

  it('provides direct-addressable public pages with honest empty states', async () => {
    const app = await renderAt('/leaderboard');
    expect(app.textContent).toContain('Sıralamalar');
    expect(app.textContent).toContain('Henüz sıralama oluşturulmadı');
  });
});
