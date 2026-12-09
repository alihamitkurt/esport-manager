import { ThemeId } from '../types/esports';
import {
  blendColors,
  getAccessibleTextColor,
  getContrastText,
  WCAG_NORMAL_TEXT_CONTRAST,
} from './themeContrast';

export interface ThemeScale {
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
  950: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  swatch: string;
  bgApp: string;
  bgSidebar: string;
  bgCard: string;
  bgInner: string;
  borderBase: string;
  scale: ThemeScale;
}

const DEEP_ESPORTS_SURFACES = {
  bgApp: '#0B0C0F',
  bgSidebar: '#111318',
  bgCard: '#17191F',
  bgInner: '#111318',
  borderBase: '#292C34',
};

const BASE_THEMES: ThemeDefinition[] = [
  {
    id: 'bordo',
    name: 'Altın',
    swatch: '#C9A646',
    bgApp: '#0b0c10',
    bgSidebar: '#101218',
    bgCard: '#13151c',
    bgInner: '#0d0f14',
    borderBase: '#27272a',
    scale: {
      100: '#fff8df',
      200: '#f6e8b8',
      300: '#ead48b',
      400: '#dfbf62',
      500: '#c9a646',
      600: '#b58f2e',
      700: '#a98526',
      800: '#80621c',
      900: '#624a17',
      950: '#3b2b0d',
    },
  },
  {
    id: 'kirmizi',
    name: 'Kırmızı',
    swatch: '#dc2626',
    bgApp: '#0c0a0b',
    bgSidebar: '#131012',
    bgCard: '#171316',
    bgInner: '#100d0f',
    borderBase: '#2d2427',
    scale: {
      100: '#fee2e2',
      200: '#fecaca',
      300: '#fca5a5',
      400: '#f87171',
      500: '#ef4444',
      600: '#dc2626',
      700: '#b91c1c',
      800: '#991b1b',
      900: '#7f1d1d',
      950: '#450a0a',
    },
  },
  {
    id: 'mavi',
    name: 'Mavi',
    swatch: '#2563eb',
    bgApp: '#090c12',
    bgSidebar: '#0e131d',
    bgCard: '#111722',
    bgInner: '#0b1018',
    borderBase: '#222b3a',
    scale: {
      100: '#dbeafe',
      200: '#bfdbfe',
      300: '#93c5fd',
      400: '#60a5fa',
      500: '#3b82f6',
      600: '#2563eb',
      700: '#1d4ed8',
      800: '#1e40af',
      900: '#1e3a8a',
      950: '#172554',
    },
  },
  {
    id: 'lacivert',
    name: 'Lacivert',
    swatch: '#3730a3',
    bgApp: '#080a14',
    bgSidebar: '#0d101f',
    bgCard: '#111426',
    bgInner: '#0a0d1a',
    borderBase: '#232842',
    scale: {
      100: '#e0e7ff',
      200: '#c7d2fe',
      300: '#a5b4fc',
      400: '#818cf8',
      500: '#6366f1',
      600: '#4f46e5',
      700: '#4338ca',
      800: '#3730a3',
      900: '#312e81',
      950: '#1e1b4b',
    },
  },
  {
    id: 'mor',
    name: 'Mor',
    swatch: '#7c3aed',
    bgApp: '#0b0912',
    bgSidebar: '#120f1d',
    bgCard: '#161224',
    bgInner: '#0e0b18',
    borderBase: '#2b243d',
    scale: {
      100: '#ede9fe',
      200: '#ddd6fe',
      300: '#c4b5fd',
      400: '#a78bfa',
      500: '#8b5cf6',
      600: '#7c3aed',
      700: '#6d28d9',
      800: '#5b21b6',
      900: '#4c1d95',
      950: '#2e1065',
    },
  },
  {
    id: 'yesil',
    name: 'Yeşil',
    swatch: '#16a34a',
    bgApp: '#080d0a',
    bgSidebar: '#0d1510',
    bgCard: '#111914',
    bgInner: '#0a110d',
    borderBase: '#213026',
    scale: {
      100: '#dcfce7',
      200: '#bbf7d0',
      300: '#86efac',
      400: '#4ade80',
      500: '#22c55e',
      600: '#16a34a',
      700: '#15803d',
      800: '#166534',
      900: '#14532d',
      950: '#052e16',
    },
  },
  {
    id: 'zumrut',
    name: 'Zümrüt',
    swatch: '#059669',
    bgApp: '#080e0d',
    bgSidebar: '#0c1614',
    bgCard: '#101b19',
    bgInner: '#091210',
    borderBase: '#1f332f',
    scale: {
      100: '#d1fae5',
      200: '#a7f3d0',
      300: '#6ee7b7',
      400: '#34d399',
      500: '#10b981',
      600: '#059669',
      700: '#047857',
      800: '#065f46',
      900: '#064e3b',
      950: '#022c22',
    },
  },
  {
    id: 'turuncu',
    name: 'Turuncu',
    swatch: '#ea580c',
    bgApp: '#0e0b09',
    bgSidebar: '#16110e',
    bgCard: '#1a1411',
    bgInner: '#120e0b',
    borderBase: '#332720',
    scale: {
      100: '#ffedd5',
      200: '#fed7aa',
      300: '#fdba74',
      400: '#fb923c',
      500: '#f97316',
      600: '#ea580c',
      700: '#c2410c',
      800: '#9a3412',
      900: '#7c2d12',
      950: '#431407',
    },
  },
  {
    id: 'altin',
    name: 'Şampanya',
    swatch: '#E8D28A',
    bgApp: '#0d0c08',
    bgSidebar: '#15130d',
    bgCard: '#191610',
    bgInner: '#110f0a',
    borderBase: '#322c1d',
    scale: {
      100: '#fffdf4',
      200: '#fbf1d2',
      300: '#f1dfaa',
      400: '#e8d28a',
      500: '#d9bd70',
      600: '#c4a454',
      700: '#a9893d',
      800: '#80652b',
      900: '#604b20',
      950: '#392c13',
    },
  },
  {
    id: 'gri',
    name: 'Gri',
    swatch: '#52525b',
    bgApp: '#0a0b0d',
    bgSidebar: '#111216',
    bgCard: '#15171c',
    bgInner: '#0d0e12',
    borderBase: '#2a2d35',
    scale: {
      100: '#f4f4f5',
      200: '#e4e4e7',
      300: '#d4d4d8',
      400: '#a1a1aa',
      500: '#71717a',
      600: '#52525b',
      700: '#3f3f46',
      800: '#323238',
      900: '#27272a',
      950: '#18181b',
    },
  },
];

export const THEMES: ThemeDefinition[] = BASE_THEMES.map((theme) => ({
  ...theme,
  ...DEEP_ESPORTS_SURFACES,
  ...(theme.id === 'kirmizi'
    ? {
        bgApp: '#0b090c',
        bgSidebar: '#130d12',
        bgCard: '#1b1218',
        bgInner: '#100b10',
        borderBase: '#38252d',
      }
    : {}),
}));

export function getThemeDefinition(themeId?: string): ThemeDefinition {
  return THEMES.find((t) => t.id === themeId) || THEMES[0];
}

function getAccessibleHoverColor(theme: ThemeDefinition): string {
  const primaryTextColor = getContrastText(theme.scale[700]).color;
  const candidates = [
    theme.scale[600],
    theme.scale[700],
    theme.scale[800],
    theme.scale[900],
    theme.scale[950],
  ];
  return (
    candidates.find((color) => {
      const contrast = getContrastText(color);
      return (
        contrast.color === primaryTextColor &&
        contrast.contrastRatio >= WCAG_NORMAL_TEXT_CONTRAST
      );
    }) || theme.scale[700]
  );
}

export function applyThemeToDocument(themeId?: ThemeId): ThemeDefinition {
  const theme = getThemeDefinition(themeId);
  if (typeof document === 'undefined') return theme;

  const root = document.documentElement;
  const hoverColor = getAccessibleHoverColor(theme);
  root.dataset.theme = theme.id;
  root.style.setProperty('--theme-bg-app', theme.bgApp);
  root.style.setProperty('--theme-bg-sidebar', theme.bgSidebar);
  root.style.setProperty('--theme-bg-card', theme.bgCard);
  root.style.setProperty('--theme-bg-inner', theme.bgInner);
  root.style.setProperty('--theme-border-base', theme.borderBase);
  root.style.setProperty('--theme-primary', theme.scale[700]);
  root.style.setProperty('--theme-hover', hoverColor);
  const accentRgb = theme.scale[500]
    .slice(1)
    .match(/.{2}/g)
    ?.map((channel) => Number.parseInt(channel, 16))
    .join(' ');
  if (!accentRgb) throw new Error(`Tema aksan rengi çözümlenemedi: ${theme.scale[500]}`);
  root.style.setProperty('--theme-rgb', accentRgb);
  root.style.setProperty('--accent-contrast-text', getAccessibleTextColor(theme.scale[700]));
  root.style.setProperty('--accent-hover-contrast-text', getAccessibleTextColor(hoverColor));
  root.style.setProperty(
    '--accent-tint-contrast-text',
    getAccessibleTextColor(blendColors(theme.scale[500], theme.bgCard, 0.2))
  );
  root.style.setProperty(
    '--accent-tint-15',
    `color-mix(in srgb, ${theme.scale[500]} 15%, transparent)`
  );
  root.style.setProperty(
    '--accent-tint-20',
    `color-mix(in srgb, ${theme.scale[500]} 20%, transparent)`
  );
  root.style.setProperty(
    '--accent-deep-contrast-text',
    getAccessibleTextColor(blendColors(theme.scale[950], theme.bgSidebar, 0.7))
  );
  root.style.setProperty('--accent-outline', theme.scale[300]);

  (Object.keys(theme.scale) as unknown as Array<keyof ThemeScale>).forEach((step) => {
    root.style.setProperty(`--theme-accent-${step}`, theme.scale[step]);
  });

  return theme;
}
