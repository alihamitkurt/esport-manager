import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App';
import { LocalStorageAdapter, STORAGE_KEY } from './storage';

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
    expect(app.textContent).toContain('OYUNCU OL.');
    expect(app.textContent).toContain('eSport Manager');
    expect(app.textContent).not.toContain('esport-manager');
    expect(app.textContent).toContain('Hemen katıl');
    expect(app.textContent).toContain('Yaklaşan turnuvalar');
    expect(app.textContent).not.toContain('Duyurular');
    expect(app.textContent).not.toContain('Henüz haber yayınlanmadı');
    expect(app.textContent).not.toContain('Topluluk özeti');
    expect(app.querySelector('a[href="/login"]')?.textContent).toContain('Giriş yap');
    expect(app.querySelector('a[href="/register"]')?.textContent).toContain('Kayıt ol');
    expect(app.querySelector('a[href="/login?mode=signup"]')).toBeNull();

    const playersLink = app.querySelector('a[href="/players"]');
    expect(playersLink).toBeTruthy();
    await act(async () => playersLink?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    expect(window.location.pathname).toBe('/players');
    expect(app.textContent).toContain('Platformdaki oyuncuların oyun profillerini');
    expect(app.textContent).toContain('Oyuncu profilleri');
    expect(app.textContent).not.toContain('Topluluk oyuncuları');
  });

  it('removes the community feed and redirects old links home', async () => {
    const app = await renderAt('/news');
    expect(window.location.pathname).toBe('/');
    expect(app.textContent).not.toContain('Topluluk akışı');
    expect(app.querySelector('a[href="/news"]')).toBeNull();
    expect(app.textContent).toContain('Yaklaşan turnuvalar');
  });

  it('provides direct-addressable public pages with honest empty states', async () => {
    const app = await renderAt('/leaderboard');
    expect(app.textContent).toContain('Sıralamalar');
    expect(app.textContent).toContain('Henüz turnuva sıralaması oluşturulmadı');
  });
});
