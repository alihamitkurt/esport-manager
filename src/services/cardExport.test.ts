import { describe, expect, it } from 'vitest';
import {
  CARD_EXPORT_DIMENSIONS,
  createCardFilename,
  ExportCard,
  getBackgroundOpacitySettings,
  getCoverImageRect,
  getRosterCardLayout,
  getRosterPlayerRowLayout,
  getRosterPlayerDisplayName,
  getArenaScene,
} from './cardExport';
import { Tournament } from '../types/esports';

const tournament: Tournament = {
  id: 'tournament-1',
  name: 'Kış Kupası',
  category: 'internal',
  visibility: 'private',
  gameId: 'game-1',
  gameSnapshot: { id: 'game-1', name: 'Valorant' },
  date: '2026-12-04',
  status: 'ongoing',
  generalNotes: '',
  participants: [],
  teams: [],
  matches: [],
  bracketRounds: [],
  externalResults: [],
  createdAt: '2026-12-04T00:00:00.000Z',
  updatedAt: '2026-12-04T00:00:00.000Z',
};

describe('PNG card export', () => {
  it('uses the exact supported social and banner dimensions', () => {
    expect(CARD_EXPORT_DIMENSIONS.portrait).toEqual({ width: 1080, height: 1350 });
    expect(CARD_EXPORT_DIMENSIONS.landscape).toEqual({ width: 1920, height: 1080 });
    expect(CARD_EXPORT_DIMENSIONS.portrait.width / CARD_EXPORT_DIMENSIONS.portrait.height)
      .toBeCloseTo(0.8);
    expect(CARD_EXPORT_DIMENSIONS.landscape.width / CARD_EXPORT_DIMENSIONS.landscape.height)
      .toBeCloseTo(16 / 9);
  });

  it('selects an arena lighting scene for supported game names and falls back to the club theme', () => {
    expect(getArenaScene('VALORANT')).toBe('valorant');
    expect(getArenaScene('Counter-Strike 2')).toBe('cs2');
    expect(getArenaScene('League of Legends')).toBe('league');
    expect(getArenaScene('Wild Rift')).toBe('league');
    expect(getArenaScene('PUBG: Battlegrounds')).toBe('pubg');
    expect(getArenaScene('eFootball 2026')).toBe('efootball');
    expect(getArenaScene('Özel Bir Oyun')).toBe('default');
  });

  it('crops background image sources to cover both canvas formats without stretching', () => {
    const portrait = getCoverImageRect(1920, 1080, 1080, 1350);
    expect(portrait.overflowX).toBeCloseTo(1320);
    expect(portrait.destinationX).toBeCloseTo(-660);
    expect(portrait.destinationY).toBe(0);
    expect(portrait.destinationWidth).toBeCloseTo(2400);
    expect(portrait.destinationHeight).toBeCloseTo(1350);

    const landscape = getCoverImageRect(1080, 1920, 1920, 1080);
    expect(landscape.overflowX).toBe(0);
    expect(landscape.destinationX).toBe(0);
    expect(landscape.destinationY).toBeCloseTo(-1166.67, 1);
    expect(landscape.destinationWidth).toBe(1920);
    expect(landscape.destinationHeight).toBeCloseTo(3413.33, 1);
  });

  it('pans horizontally from edge to edge without changing the cover scale', () => {
    const left = getCoverImageRect(1920, 1080, 1080, 1350, -1);
    const center = getCoverImageRect(1920, 1080, 1080, 1350, 0);
    const right = getCoverImageRect(1920, 1080, 1080, 1350, 1);
    const overPanned = getCoverImageRect(1920, 1080, 1080, 1350, 4);

    expect(left.destinationX).toBe(0);
    expect(center.destinationX).toBeCloseTo(-660);
    expect(right.destinationX).toBeCloseTo(-1320);
    expect(overPanned.destinationX).toBeCloseTo(right.destinationX);
    expect([left, center, right].every((rect) => rect.overflowX >= 0)).toBe(true);

    const landscapeLeft = getCoverImageRect(3000, 1000, 1920, 1080, -1);
    const landscapeCenter = getCoverImageRect(3000, 1000, 1920, 1080, 0);
    const landscapeRight = getCoverImageRect(3000, 1000, 1920, 1080, 1);
    expect(landscapeLeft.destinationX).toBe(0);
    expect(landscapeCenter.destinationX).toBeCloseTo(-660);
    expect(landscapeRight.destinationX).toBeCloseTo(-1320);
  });

  it('maps background visibility from 10% to 100% while maintaining a dark text scrim', () => {
    const low = getBackgroundOpacitySettings(0.1);
    const defaultOpacity = getBackgroundOpacitySettings(0.35);
    const high = getBackgroundOpacitySettings(1);
    const outsideRange = getBackgroundOpacitySettings(2);

    expect(low.imageAlpha).toBe(0.1);
    expect(high.imageAlpha).toBe(1);
    expect(defaultOpacity.imageAlpha).toBe(0.35);
    expect(low.scrimCenter).toBeGreaterThan(high.scrimCenter);
    expect(high.scrimCenter).toBeGreaterThanOrEqual(0.35);
    expect(outsideRange.imageAlpha).toBe(1);
    expect(high.scrimTop).toBeGreaterThan(high.scrimCenter);
    expect(high.scrimBottom).toBeGreaterThan(high.scrimCenter);
  });

  it('keeps 4–6 starter rows and substitute strips inside both card formats', () => {
    const formats = [
      { width: 1080, height: 1350 },
      { width: 1920, height: 1080 },
    ];

    for (const { width, height } of formats) {
      for (const starterCount of [4, 5, 6]) {
        const layout = getRosterCardLayout(width, height, starterCount, 2);
        const lastStarterBottom =
          layout.startersTop +
          starterCount * layout.starterRowHeight +
          (starterCount - 1) * layout.starterGap;
        const lastSubstituteBottom =
          layout.substituteCardsY + layout.substituteCardHeight;

        expect(layout.startersTop).toBeGreaterThanOrEqual(height * 0.305);
        expect(lastStarterBottom).toBeLessThanOrEqual(height * 0.865);
        expect(lastSubstituteBottom).toBeLessThanOrEqual(height * 0.865);
      }
    }
  });

  it('centers starter rows vertically when there are no substitutes', () => {
    const layout = getRosterCardLayout(1080, 1350, 4, 0);
    const lastStarterBottom =
      layout.startersTop +
      4 * layout.starterRowHeight +
      3 * layout.starterGap;

    expect((layout.startersTop + lastStarterBottom) / 2).toBeCloseTo(1350 * 0.585);
    expect(layout.substituteColumns).toBe(0);
  });

  it('uses only the IGN and captain area before a right-aligned role in both formats', () => {
    for (const { width, height } of [
      { width: 1080, height: 1350 },
      { width: 1920, height: 1080 },
    ]) {
      const cardLayout = getRosterCardLayout(width, height, 5, 2);
      const rowLayout = getRosterPlayerRowLayout(
        cardLayout.contentWidth,
        height,
        cardLayout.contentX,
        cardLayout.contentWidth
      );

      expect(rowLayout.nameX).toBeGreaterThan(cardLayout.contentX);
      expect(rowLayout.nameAreaWidth).toBeGreaterThan(width * 0.25);
      expect(rowLayout.roleX).toBeGreaterThan(rowLayout.nameX + rowLayout.nameAreaWidth);
      expect(rowLayout.bodyRight).toBeLessThanOrEqual(
        cardLayout.contentX + cardLayout.contentWidth
      );
      expect(rowLayout.bodyRight - rowLayout.roleWidth).toBe(rowLayout.roleX);
    }
  });

  it('prefers the tournament game IGN and falls back to the general player name', () => {
    expect(getRosterPlayerDisplayName('Nick#TR1', 'GeneralNick')).toBe('Nick#TR1');
    expect(getRosterPlayerDisplayName('  ', 'GeneralNick')).toBe('GeneralNick');
    expect(getRosterPlayerDisplayName(undefined, undefined)).toBe('Oyuncu (kayıt yok)');
  });

  it('creates safe, localized card download filenames', () => {
    const roster: ExportCard = {
      kind: 'roster',
      tournament,
      team: {
        id: 'team-1',
        name: 'Şampiyonlar Üç',
        starters: [],
        substitutes: [],
        notes: '',
        createdAt: tournament.createdAt,
        updatedAt: tournament.updatedAt,
      },
    };
    const match: ExportCard = {
      kind: 'match',
      tournament,
      match: {
        id: 'match-1',
        teamAId: 'team-1',
        teamBId: 'team-2',
        teamASnapshotName: 'Şampiyonlar',
        teamBSnapshotName: 'Üçler',
        status: 'scheduled',
        createdAt: tournament.createdAt,
        updatedAt: tournament.updatedAt,
      },
    };

    expect(createCardFilename(roster, 'portrait')).toBe('kadro-sampiyonlar-uc-portrait.png');
    expect(createCardFilename(match, 'landscape')).toBe('mac-sampiyonlar-ucler-landscape.png');
  });
});
