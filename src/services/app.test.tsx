import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import App from '../App';
import {
  addGame,
  addParticipantsToTournament,
  assignPlayerToTeam,
  createTeamInTournament,
  createTournament,
  upsertPlayer,
} from '../services/domain';
import { createEmptyDatabase, LocalStorageAdapter, STORAGE_KEY } from '../services/storage';

const testAdmin: User = {
  id: 'test-admin',
  app_metadata: { role: 'admin', provider: 'email', providers: ['email'] },
  user_metadata: {},
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00.000Z',
  email: 'admin@example.com',
  email_confirmed_at: '2026-01-02T00:00:00.000Z',
};

async function renderApp(root: Root) {
  await Promise.all([
    import('../components/AdminLayout'),
    import('../pages/DashboardPage'),
    import('../pages/PlayersPage'),
    import('../pages/ClubTeamsPage'),
    import('../pages/TournamentsPage'),
    import('../pages/GamesPage'),
    import('../pages/SettingsPage'),
  ]);
  await act(async () =>
    root.render(
      <App
        initialAuthUser={testAdmin}
        storageAdapter={new LocalStorageAdapter(STORAGE_KEY)}
      />
    )
  );
}

function setNativeInputValue(
  input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string
) {
  const proto =
    input instanceof HTMLSelectElement
      ? window.HTMLSelectElement.prototype
      : input instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('App UI Integration', () => {
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    window.history.replaceState({}, '', '/admin');
  });

  it('renders navigation sections, omits Oyuncu Havuzu Özeti, and displays game-based unique player counts', async () => {
    let db = createEmptyDatabase();
    const val = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = val.db;
    const lol = addGame(db, { name: 'League of Legends', ranks: [], roles: [] });
    db = lol.db;

    db = upsertPlayer(db, {
      nickname: 'İsmet',
      status: 'active',
      gameProfiles: [
        { gameId: val.game.id, gameNameSnapshot: 'Valorant', inGameName: 'Ismet#TR1', rank: 'Elmas' },
        { gameId: lol.game.id, gameNameSnapshot: 'League of Legends', inGameName: 'IsmetLoL', rank: 'Altın' },
      ],
      customFields: [],
    }).db;

    db = upsertPlayer(db, {
      nickname: 'Çağrı',
      status: 'passive',
      gameProfiles: [
        { gameId: val.game.id, gameNameSnapshot: 'Valorant', inGameName: 'Cagri#TR1', rank: 'Yücelik' },
      ],
      customFields: [],
    }).db;

    new LocalStorageAdapter(STORAGE_KEY).save(db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await renderApp(root);

    // Requirement 4: Dashboard should NOT show "Oyuncu Havuzu Özeti"
    expect(container.textContent).toContain('Son Turnuvalar');
    expect(container.textContent).not.toContain('Oyuncu Havuzu Özeti');

    // Navigate to Players Pool
    const playersNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Oyuncular')
    );
    await act(async () => {
      playersNavBtn!.click();
    });
    expect(container.textContent).toContain('Merkezi Oyuncu Havuzu');

    // Requirement 3: Select Valorant -> shows "VALORANT — 2 Oyuncu"
    const gameSelect = container.querySelector('select[aria-label="Oyuna göre filtrele"]') as HTMLSelectElement;
    expect(gameSelect).toBeTruthy();

    await act(async () => {
      setNativeInputValue(gameSelect, val.game.id);
    });
    const countBanner = container.querySelector('[data-testid="selected-game-player-count"]');
    expect(countBanner?.textContent).toContain('VALORANT — 2 Oyuncu');

    // Searching must NOT alter total player count for selected game
    const searchInput = container.querySelector('input[placeholder*="Oyuncu adı"]') as HTMLInputElement;
    await act(async () => {
      setNativeInputValue(searchInput, 'ismet');
    });
    expect(countBanner?.textContent).toContain('VALORANT — 2 Oyuncu');
    expect(countBanner?.textContent).toContain('Filtrelenen sonuç: 1 oyuncu');

    // Switch to League of Legends -> shows "LEAGUE OF LEGENDS — 1 Oyuncu"
    await act(async () => {
      setNativeInputValue(gameSelect, lol.game.id);
    });
    expect(countBanner?.textContent).toContain('LEAGUE OF LEGENDS — 1 Oyuncu');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('keeps unreadable local data unchanged until the user confirms an empty database', async () => {
    const raw = '{"games":';
    window.localStorage.setItem(STORAGE_KEY, raw);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);

    try {
      await renderApp(root);
      expect(container.textContent).toContain('Veritabanı güvenli biçimde yüklenemedi');
      expect(container.textContent).toContain('Ham veriyi indir');
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw);

      const resetButton = Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Boş veritabanıyla devam et')
      );
      expect(resetButton).toBeTruthy();
      await act(async () => resetButton?.click());
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw);

      confirm.mockReturnValue(true);
      await act(async () => resetButton?.click());
      expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}').tournaments).toEqual([]);
    } finally {
      confirm.mockRestore();
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it('creates a persistent club roster and imports it through the tournament UI', async () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const captain = upsertPlayer(db, {
      nickname: 'Kaptan',
      status: 'active',
      gameProfiles: [{
        gameId: game.game.id,
        gameNameSnapshot: game.game.name,
        inGameName: 'Kaptan#TR1',
        rank: 'Elmas',
      }],
      customFields: [],
    });
    db = captain.db;
    const substitute = upsertPlayer(db, {
      nickname: 'Yedek',
      status: 'active',
      gameProfiles: [{
        gameId: game.game.id,
        gameNameSnapshot: game.game.name,
        inGameName: 'Yedek#TR1',
        rank: 'Altın',
      }],
      customFields: [],
    });
    db = substitute.db;
    const tournament = createTournament(db, {
      name: 'Kulüp Kupası',
      gameId: game.game.id,
      date: '2026-07-01',
      status: 'planned',
    });
    new LocalStorageAdapter(STORAGE_KEY).save(tournament.db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await renderApp(root);

    const clickButton = async (button: HTMLButtonElement) => {
      await act(async () => button.click());
    };
    const teamsNav = Array.from(container.querySelectorAll('nav[aria-label="Yönetim menüsü"] button')).find((button) =>
      button.textContent?.includes('Takımlar')
    ) as HTMLButtonElement;
    await clickButton(teamsNav);
    await clickButton(
      Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Yeni Takım Oluştur')
      ) as HTMLButtonElement
    );

    let dialog = container.querySelector('[role="dialog"]')!;
    const inputs = dialog.querySelectorAll('input');
    await act(async () => {
      setNativeInputValue(inputs[0], 'Night Shift');
      setNativeInputValue(dialog.querySelector('select')!, game.game.id);
    });
    dialog = container.querySelector('[role="dialog"]')!;
    const assignmentSelects = dialog.querySelectorAll('select');
    await act(async () => {
      setNativeInputValue(assignmentSelects[1], 'starter');
      setNativeInputValue(assignmentSelects[2], 'substitute');
    });
    const captainRadio = dialog.querySelector('input[type="radio"]') as HTMLInputElement;
    await act(async () => captainRadio.click());
    await clickButton(
      Array.from(dialog.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Takımı Oluştur')
      ) as HTMLButtonElement
    );

    let saved = new LocalStorageAdapter(STORAGE_KEY).load();
    expect(saved.clubTeams).toHaveLength(1);
    expect(saved.clubTeams[0]).toMatchObject({
      name: 'Night Shift',
      gameId: game.game.id,
      captainId: captain.player.id,
      playerIds: [captain.player.id],
      substituteIds: [substitute.player.id],
    });

    const tournamentsNav = Array.from(container.querySelectorAll('nav[aria-label="Yönetim menüsü"] button')).find((button) =>
      button.textContent?.includes('Turnuvalar')
    ) as HTMLButtonElement;
    await clickButton(tournamentsNav);
    await clickButton(
      Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Yönetim Ekranı')
      ) as HTMLButtonElement
    );
    await clickButton(
      Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Kayıtlı Takımlardan Aktar')
      ) as HTMLButtonElement
    );
    dialog = container.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Night Shift');
    await clickButton(
      Array.from(dialog.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Turnuvaya Aktar')
      ) as HTMLButtonElement
    );

    saved = new LocalStorageAdapter(STORAGE_KEY).load();
    expect(saved.tournaments[0].participants.map((participant) => participant.playerId)).toEqual([
      captain.player.id,
      substitute.player.id,
    ]);
    expect(saved.tournaments[0].teams[0]).toMatchObject({
      clubTeamId: saved.clubTeams[0].id,
      starters: [captain.player.id],
      substitutes: [substitute.player.id],
      captainPlayerId: captain.player.id,
    });
    expect(container.textContent).toContain('Kulüp takımı ve kadrosu turnuvaya aktarıldı.');

    await act(async () => root.unmount());
    container.remove();
  });

  it('filters players in Team Picker modal with Turkish-insensitive substring search and adds selected player', async () => {
    let db = createEmptyDatabase();
    const val = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = val.db;

    db = upsertPlayer(db, {
      nickname: 'İsmetYılmaz',
      status: 'active',
      gameProfiles: [
        { gameId: val.game.id, gameNameSnapshot: 'Valorant', inGameName: 'Ismet#TR1', rank: 'Yücelik' },
      ],
      customFields: [],
    }).db;

    db = upsertPlayer(db, {
      nickname: 'MehmetDemir',
      status: 'active',
      gameProfiles: [
        { gameId: val.game.id, gameNameSnapshot: 'Valorant', inGameName: 'Mehmet#TR1', rank: 'Elmas' },
      ],
      customFields: [],
    }).db;

    const trn = createTournament(db, {
      name: 'Kış Kupası',
      gameId: val.game.id,
      date: '2026-12-06',
      status: 'ongoing',
    });
    db = trn.db;
    db = createTeamInTournament(db, trn.tournament.id, 'BOZOK').db;

    new LocalStorageAdapter(STORAGE_KEY).save(db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await renderApp(root);

    // Open Tournaments -> open Kış Kupası -> Takımlar tab
    const trnNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Turnuvalar')
    );
    await act(async () => {
      trnNavBtn!.click();
    });

    const manageBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Yönetim Ekranı')
    );
    await act(async () => {
      manageBtn!.click();
    });

    expect(container.textContent).toContain('Manuel Takım Yönetimi');

    // Click "+ As Ekle"
    const addStarterBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('As Ekle')
    );
    await act(async () => {
      addStarterBtn!.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();

    // Type "ismet" (lowercase Turkish-folded) into picker search
    const pickerInput = dialog!.querySelector('input[type="text"]') as HTMLInputElement;
    await act(async () => {
      setNativeInputValue(pickerInput, 'ismet');
    });

    expect(dialog!.textContent).toContain('İsmetYılmaz');
    expect(dialog!.textContent).not.toContain('MehmetDemir');

    // Click matching player to add to team
    const playerPickBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('İsmetYılmaz')
    );
    await act(async () => {
      playerPickBtn!.click();
    });

    // Close picker & verify player is in BOZOK starters
    const closeBtn = dialog!.querySelector('button') as HTMLButtonElement;
    await act(async () => {
      closeBtn.click();
    });
    expect(container.textContent).toContain('As Oyuncular (1)');
    expect(container.textContent).toContain('İsmetYılmaz');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('reorders players inside a team via drag-and-drop without breaking cross-team movement or captaincy', async () => {
    let db = createEmptyDatabase();
    const val = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = val.db;

    const p1 = upsertPlayer(db, { nickname: 'Birinci', status: 'active', gameProfiles: [], customFields: [] });
    db = p1.db;
    const p2 = upsertPlayer(db, { nickname: 'İkinci', status: 'active', gameProfiles: [], customFields: [] });
    db = p2.db;
    const p3 = upsertPlayer(db, { nickname: 'Üçüncü', status: 'active', gameProfiles: [], customFields: [] });
    db = p3.db;

    const trn = createTournament(db, {
      name: 'Sıralama Kupası',
      gameId: val.game.id,
      date: '2026-12-06',
      status: 'ongoing',
    });
    db = trn.db;
    const tm = createTeamInTournament(db, trn.tournament.id, 'BOZOK');
    db = tm.db;

    // Pre-populate BOZOK starters: [Birinci (Captain), İkinci, Üçüncü]
    const adapter = new LocalStorageAdapter(STORAGE_KEY);
    db = {
      ...db,
      tournaments: db.tournaments.map((t) => ({
        ...t,
        participants: [p1.player, p2.player, p3.player].map((pl) => ({
          id: `part_${pl.id}`,
          playerId: pl.id,
          addedAt: new Date().toISOString(),
          playerSnapshot: { nickname: pl.nickname, customFields: [] },
        })),
        teams: t.teams.map((team) => ({
          ...team,
          starters: [p1.player.id, p2.player.id, p3.player.id],
          captainPlayerId: p1.player.id,
        })),
      })),
    };
    adapter.save(db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await renderApp(root);

    const trnNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Turnuvalar')
    );
    await act(async () => {
      trnNavBtn!.click();
    });
    const manageBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Yönetim Ekranı')
    );
    await act(async () => {
      manageBtn!.click();
    });

    const getStarterRows = () =>
      Array.from(container.querySelectorAll('[draggable="true"]')).filter((el) =>
        ['Birinci', 'İkinci', 'Üçüncü'].some((n) => el.textContent?.includes(n))
      ) as HTMLElement[];

    let rows = getStarterRows();
    expect(rows.map((r) => r.textContent)).toHaveLength(3);
    expect(rows[0].textContent).toContain('Birinci');
    expect(rows[2].textContent).toContain('Üçüncü');

    // Mock bounding rect on target row (Birinci) so clientY=5 is in top half
    rows[0].getBoundingClientRect = () =>
      ({ top: 0, height: 40, bottom: 40, left: 0, right: 200, width: 200 } as DOMRect);

    const store: Record<string, string> = {};
    const mockDataTransfer = {
      setData: (k: string, v: string) => {
        store[k] = v;
      },
      getData: (k: string) => store[k] || '',
      effectAllowed: 'move',
    };

    // Drag Üçüncü (index 2) onto top half of Birinci (index 0)
    await act(async () => {
      const dragStartEvt = new Event('dragstart', { bubbles: true }) as unknown as DragEvent;
      Object.defineProperty(dragStartEvt, 'dataTransfer', { value: mockDataTransfer });
      rows[2].dispatchEvent(dragStartEvt);
    });

    await act(async () => {
      const dropEvt = new Event('drop', { bubbles: true }) as unknown as DragEvent;
      Object.defineProperty(dropEvt, 'dataTransfer', { value: mockDataTransfer });
      Object.defineProperty(dropEvt, 'clientY', { value: 5 });
      rows[0].dispatchEvent(dropEvt);
    });

    rows = getStarterRows();
    expect(rows[0].textContent).toContain('Üçüncü');
    expect(rows[1].textContent).toContain('Birinci');
    expect(rows[1].textContent).toContain('Kaptan');
    expect(rows[2].textContent).toContain('İkinci');

    // Verify persisted in LocalStorage
    const saved = new LocalStorageAdapter(STORAGE_KEY).load();
    expect(saved.tournaments[0].teams[0].starters).toEqual([
      p3.player.id,
      p1.player.id,
      p2.player.id,
    ]);
    expect(saved.tournaments[0].teams[0].captainPlayerId).toBe(p1.player.id);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('previews random teams without changing saved teams until confirmation', async () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const players = [];
    for (const nickname of ['Bir', 'İki', 'Üç', 'Dört']) {
      const created = upsertPlayer(db, {
        nickname,
        status: 'active',
        gameProfiles: [],
        customFields: [],
      });
      db = created.db;
      players.push(created.player);
    }
    const tournamentResult = createTournament(db, {
      name: 'Rastgele Kupa',
      gameId: game.game.id,
      date: '2026-12-04',
      status: 'ongoing',
    });
    db = addParticipantsToTournament(
      tournamentResult.db,
      tournamentResult.tournament.id,
      players.map((player) => player.id)
    );
    const oldTeam = createTeamInTournament(db, tournamentResult.tournament.id, 'Eski Takım');
    db = assignPlayerToTeam(
      oldTeam.db,
      tournamentResult.tournament.id,
      oldTeam.team.id,
      players[0].id,
      'starter'
    );
    new LocalStorageAdapter(STORAGE_KEY).save(db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await renderApp(root);

    const tournamentNav = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Turnuvalar')
    );
    await act(async () => tournamentNav!.click());
    const manageButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Yönetim Ekranı')
    );
    await act(async () => manageButton!.click());

    const randomizeButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Rastgele Dağıt')
    );
    await act(async () => randomizeButton!.click());
    const dialog = container.querySelector('[role="dialog"]')!;
    const previewButton = Array.from(dialog.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Önizleme Oluştur')
    );
    await act(async () => previewButton!.click());

    const beforeConfirm = new LocalStorageAdapter(STORAGE_KEY).load().tournaments[0];
    expect(beforeConfirm.teams).toHaveLength(1);
    expect(beforeConfirm.teams[0].name).toBe('Eski Takım');
    expect(beforeConfirm.teams[0].starters).toEqual([players[0].id]);

    const confirmButton = Array.from(dialog.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Dağılımı Onayla ve Kaydet')
    );
    await act(async () => confirmButton!.click());
    const afterConfirm = new LocalStorageAdapter(STORAGE_KEY).load().tournaments[0];
    const assigned = afterConfirm.teams.flatMap((team) => [...team.starters, ...team.substitutes]);
    const sizes = afterConfirm.teams.map((team) => team.starters.length + team.substitutes.length);
    expect(afterConfirm.teams).toHaveLength(2);
    expect(new Set(assigned)).toEqual(new Set(players.map((player) => player.id)));
    expect(new Set(assigned).size).toBe(players.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);

    await act(async () => root.unmount());
    container.remove();
  });

  it('saves identity, profile image and theme immediately and keeps them after reload', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await renderApp(root);

    const settingsButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Sistem ayarları')
    );
    await act(async () => settingsButton!.click());
    const textInputs = Array.from(container.querySelectorAll('input[type="text"]')) as HTMLInputElement[];
    await act(async () => {
      setNativeInputValue(textInputs[0], 'ARENA KULÜBÜ');
      setNativeInputValue(textInputs[1], 'Birlikte daha güçlüyüz');
    });
    expect(textInputs).toHaveLength(2);
    expect(container.textContent).toContain('Yapımcı: Ayazesd');
    expect(container.querySelector('main')?.textContent).not.toContain('Sabit Uygulama Adı');
    expect(container.querySelector('main')?.textContent).not.toContain('BOZOK E-SPORT');
    expect(document.title).toBe('Ayarlar · esport-manager');
    const themes = [
      ['Altın', 'bordo'],
      ['Kırmızı', 'kirmizi'],
      ['Mavi', 'mavi'],
      ['Lacivert', 'lacivert'],
      ['Mor', 'mor'],
      ['Yeşil', 'yesil'],
      ['Zümrüt', 'zumrut'],
      ['Turuncu', 'turuncu'],
      ['Şampanya', 'altin'],
      ['Gri', 'gri'],
    ];
    for (const [name, id] of themes) {
      const themeButton = Array.from(container.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === name
      );
      await act(async () => themeButton!.click());
      expect(document.documentElement.dataset.theme).toBe(id);
    }

    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          this.onload?.();
        }
      }
    );
    try {
      const imageInput = container.querySelector('input[type="file"][accept*="image/png"]') as HTMLInputElement;
      const imageFile = new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' });
      Object.defineProperty(imageInput, 'files', { configurable: true, value: [imageFile] });
      await act(async () => {
        imageInput.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      let saved = new LocalStorageAdapter(STORAGE_KEY).load();
      expect(saved.settings.profileImageDataUrl).toContain('data:image/png;base64,');
      expect(saved.settings.applicationName).toBe('esport-manager');
      expect(saved.settings.clubName).toBe('ARENA KULÜBÜ');
      expect(saved.settings.clubSlogan).toBe('Birlikte daha güçlüyüz');
      expect(saved.settings.themeId).toBe('gri');
      expect(container.querySelector('aside img')?.getAttribute('alt')).toBe('ARENA KULÜBÜ');
      const sidebar = container.querySelector('aside')?.textContent || '';
      expect(sidebar).toContain('esport-manager');
      expect(sidebar).toContain('ARENA KULÜBÜ');
      expect(sidebar).toContain('Birlikte daha güçlüyüz');

      const removeImageButton = Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Kaldır')
      );
      await act(async () => removeImageButton!.click());
      saved = new LocalStorageAdapter(STORAGE_KEY).load();
      expect(saved.settings.profileImageDataUrl).toBe('');
    } finally {
      vi.unstubAllGlobals();
    }

    await act(async () => root.unmount());
    container.remove();
  });

  it('previews and imports CSV players with duplicate updates and invalid-row skips', async () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const existing = upsertPlayer(db, {
      nickname: 'Ayaz',
      realName: 'Mevcut İsim',
      status: 'active',
      gameProfiles: [
        {
          gameId: game.game.id,
          gameNameSnapshot: game.game.name,
          inGameName: 'Ayaz#1',
          rank: 'Bronz',
        },
      ],
      customFields: [],
    });
    new LocalStorageAdapter(STORAGE_KEY).save(existing.db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await renderApp(root);

    const playersButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Oyuncular')
    );
    await act(async () => playersButton!.click());
    const importButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Toplu İçe Aktar')
    );
    await act(async () => importButton!.click());

    const dialog = container.querySelector('[role="dialog"]')!;
    const textarea = dialog.querySelector('textarea')!;
    await act(async () => {
      setNativeInputValue(
        textarea,
        'Kullanıcı Adı,Gerçek İsim,Discord Adı,Oyun Adı,Rank,Puan\n' +
          ' ayaz ,,ayaz#999,Valorant,Elmas,1200\n' +
          'Çağrı,"Çağrı, Yılmaz",cagri#123,Valorant,Altın,800\n' +
          ',,bad,,,\n' +
          'Gökhan,,gokhan#123,Valorant,Platin,600'
      );
    });
    expect(dialog.textContent).toContain('Mükerrer - Atlanacak');
    expect(dialog.textContent).toContain('Hatalı Satır');

    const duplicateSelect = dialog.querySelector('select')!;
    await act(async () => setNativeInputValue(duplicateSelect, 'update'));
    expect(dialog.textContent).toContain('Mükerrer - Güncellenecek');
    expect(dialog.textContent).toContain('Çağrı, Yılmaz');

    const confirmButton = Array.from(dialog.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('İçe Aktar')
    );
    await act(async () => confirmButton!.click());

    const saved = new LocalStorageAdapter(STORAGE_KEY).load();
    expect(saved.players).toHaveLength(3);
    const ayaz = saved.players.find((player) => player.nickname === 'Ayaz')!;
    expect(ayaz.realName).toBe('Mevcut İsim');
    expect(ayaz.discord).toBe('ayaz#999');
    expect(ayaz.gameProfiles[0].rank).toBe('Elmas');
    expect(ayaz.gameProfiles[0].customScore).toBe('1200');
    expect(saved.players.some((player) => player.nickname === 'Çağrı')).toBe(true);
    expect(saved.players.some((player) => player.nickname === 'Gökhan')).toBe(true);
    expect(container.textContent).toContain('2 yeni, 1 güncellendi, 1 atlandı');

    await act(async () => root.unmount());
    container.remove();
  });

  it('creates a score-balanced Snake Draft preview from tournament game profile scores', async () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = game.db;
    const players = [];
    for (const [index, nickname] of ['Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı'].entries()) {
      const created = upsertPlayer(db, {
        nickname,
        status: 'active',
        gameProfiles: [{
          gameId: game.game.id,
          gameNameSnapshot: game.game.name,
          inGameName: nickname,
          rank: '',
          customScore: String(600 - index * 100),
        }],
        customFields: [],
      });
      db = created.db;
      players.push(created.player);
    }
    const tournamentResult = createTournament(db, {
      name: 'Snake Draft Kupa',
      gameId: game.game.id,
      date: '2026-12-04',
      status: 'ongoing',
    });
    db = addParticipantsToTournament(
      tournamentResult.db,
      tournamentResult.tournament.id,
      players.map((player) => player.id)
    );
    new LocalStorageAdapter(STORAGE_KEY).save(db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await renderApp(root);

    const tournamentNav = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Turnuvalar')
    );
    await act(async () => tournamentNav!.click());
    const manageButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Yönetim Ekranı')
    );
    await act(async () => manageButton!.click());
    const randomizeButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Rastgele Dağıt')
    );
    await act(async () => randomizeButton!.click());

    const dialog = container.querySelector('[role="dialog"]')!;
    const modeSelect = dialog.querySelector('select')!;
    await act(async () => setNativeInputValue(modeSelect, 'snake'));
    const previewButton = Array.from(dialog.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Önizleme Oluştur')
    );
    await act(async () => previewButton!.click());

    expect(dialog.textContent).toContain('Snake Draft önizlemesi');
    expect(dialog.textContent).toContain('Toplam Puan');
    expect(dialog.textContent).toContain('Ortalama Puan');
    expect(dialog.textContent).toContain('Oyuncu Sayısı');
    expect(dialog.textContent).toContain('Bir (Puan: 600)');
    expect(dialog.textContent).toContain('Altı (Puan: 100)');

    const confirmButton = Array.from(dialog.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Dağılımı Onayla ve Kaydet')
    );
    await act(async () => confirmButton!.click());
    const savedTournament = new LocalStorageAdapter(STORAGE_KEY).load().tournaments[0];
    const assigned = savedTournament.teams.flatMap((team) => [...team.starters, ...team.substitutes]);
    expect(assigned).toHaveLength(players.length);
    expect(new Set(assigned).size).toBe(players.length);
    expect(savedTournament.teams).toHaveLength(2);

    await act(async () => root.unmount());
    container.remove();
  });

  it('keeps the undo notification across navigation and restores only the latest deletion', async () => {
    let db = createEmptyDatabase();
    const game = addGame(db, { name: 'Valorant', ranks: [], roles: [] });
    db = upsertPlayer(game.db, {
      nickname: 'Ayaz',
      status: 'active',
      gameProfiles: [],
      customFields: [],
    }).db;
    new LocalStorageAdapter(STORAGE_KEY).save(db);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await renderApp(root);

    const clickButton = async (button: HTMLButtonElement) => {
      await act(async () => button.click());
    };
    const playersNav = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Oyuncular')
    ) as HTMLButtonElement;
    await clickButton(playersNav);
    await clickButton(container.querySelector('button[title="Sil"]') as HTMLButtonElement);
    let dialog = container.querySelector('[role="dialog"]')!;
    await clickButton(
      Array.from(dialog.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Onayla ve Sil')
      ) as HTMLButtonElement
    );
    expect(container.textContent).toContain('"Ayaz" silindi.');
    expect(new LocalStorageAdapter(STORAGE_KEY).load().players).toHaveLength(0);

    const gamesNav = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Oyun Yönetimi')
    ) as HTMLButtonElement;
    await clickButton(gamesNav);
    expect(container.textContent).toContain('"Ayaz" silindi.');
    await clickButton(container.querySelector('button[title="Sil"]') as HTMLButtonElement);
    dialog = container.querySelector('[role="dialog"]')!;
    await clickButton(
      Array.from(dialog.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Onayla ve Sil')
      ) as HTMLButtonElement
    );

    expect(container.textContent).toContain('"Valorant" silindi.');
    expect(container.textContent).not.toContain('"Ayaz" silindi.');
    expect(new LocalStorageAdapter(STORAGE_KEY).load().games).toHaveLength(0);
    await clickButton(
      Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.trim() === 'Geri Al'
      ) as HTMLButtonElement
    );
    const restored = new LocalStorageAdapter(STORAGE_KEY).load();
    expect(restored.games.map((item) => item.name)).toEqual(['Valorant']);
    expect(restored.players).toHaveLength(0);
    expect(container.textContent).not.toContain('"Valorant" silindi.');

    await clickButton(container.querySelector('button[title="Sil"]') as HTMLButtonElement);
    dialog = container.querySelector('[role="dialog"]')!;
    await clickButton(
      Array.from(dialog.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Onayla ve Sil')
      ) as HTMLButtonElement
    );
    expect(container.textContent).toContain('"Valorant" silindi.');
    await clickButton(
      container.querySelector(
        'button[aria-label="Geri alma bildirimini kapat"]'
      ) as HTMLButtonElement
    );
    expect(container.textContent).not.toContain('"Valorant" silindi.');

    await act(async () => root.unmount());
    container.remove();
  });
});
