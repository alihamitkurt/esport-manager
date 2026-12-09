export const WCAG_NORMAL_TEXT_CONTRAST = 4.5;
export const WCAG_LARGE_TEXT_CONTRAST = 3;
export const CONTRAST_LIGHT_TEXT = '#FFFFFF';
export const CONTRAST_DARK_TEXT = '#0F172A';

interface RgbaColor {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

export interface ContrastTextResult {
  color: string;
  contrastRatio: number;
  whiteContrast: number;
  darkContrast: number;
  meetsNormalText: boolean;
  meetsLargeText: boolean;
}

function parseHex(hex: string): RgbaColor | null {
  const value = hex.replace(/^#/, '');
  if (![3, 4, 6, 8].includes(value.length) || !/^[\da-f]+$/i.test(value)) return null;

  const expanded =
    value.length <= 4
      ? [...value].map((digit) => digit + digit).join('')
      : value;
  const hasAlpha = expanded.length === 8;
  return {
    red: parseInt(expanded.slice(0, 2), 16),
    green: parseInt(expanded.slice(2, 4), 16),
    blue: parseInt(expanded.slice(4, 6), 16),
    alpha: hasAlpha ? parseInt(expanded.slice(6, 8), 16) / 255 : 1,
  };
}

function parseRgbComponent(component: string): number | null {
  const trimmed = component.trim();
  const percentage = trimmed.endsWith('%');
  const value = Number.parseFloat(trimmed);
  if (!Number.isFinite(value)) return null;
  const normalized = percentage ? (value / 100) * 255 : value;
  return Math.max(0, Math.min(255, normalized));
}

function parseAlphaComponent(component: string | undefined): number | null {
  if (component === undefined) return 1;
  const trimmed = component.trim();
  const percentage = trimmed.endsWith('%');
  const value = Number.parseFloat(trimmed);
  if (!Number.isFinite(value)) return null;
  return Math.max(0, Math.min(1, percentage ? value / 100 : value));
}

function parseRgb(color: string): RgbaColor | null {
  const match = color.trim().match(/^rgba?\((.*)\)$/i);
  if (!match) return null;

  const parts = match[1].includes(',')
    ? match[1].split(',').map((part) => part.trim())
    : match[1].replace(/\s*\/\s*/, ' ').trim().split(/\s+/);
  if (parts.length !== 3 && parts.length !== 4) return null;
  const [redPart, greenPart, bluePart, alphaPart] = parts;
  const red = parseRgbComponent(redPart);
  const green = parseRgbComponent(greenPart);
  const blue = parseRgbComponent(bluePart);
  const alpha = parseAlphaComponent(alphaPart);
  if (red === null || green === null || blue === null || alpha === null) return null;
  return { red, green, blue, alpha };
}

function parseColor(color: string): RgbaColor {
  const parsed = color.trim().startsWith('#') ? parseHex(color.trim()) : parseRgb(color);
  if (!parsed) throw new Error(`Geçersiz HEX/RGB renk değeri: ${color}`);
  return parsed;
}

function composite(foreground: RgbaColor, background: RgbaColor): RgbaColor {
  const alpha = foreground.alpha + background.alpha * (1 - foreground.alpha);
  if (alpha === 0) return { red: 0, green: 0, blue: 0, alpha: 0 };
  return {
    red: (foreground.red * foreground.alpha + background.red * background.alpha * (1 - foreground.alpha)) / alpha,
    green: (foreground.green * foreground.alpha + background.green * background.alpha * (1 - foreground.alpha)) / alpha,
    blue: (foreground.blue * foreground.alpha + background.blue * background.alpha * (1 - foreground.alpha)) / alpha,
    alpha,
  };
}

function opaqueColor(color: RgbaColor, canvas = parseHex('#FFFFFF')!): RgbaColor {
  return color.alpha < 1 ? composite(color, canvas) : color;
}

function linearize(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(color: string): number {
  const { red, green, blue } = opaqueColor(parseColor(color));
  return 0.2126 * linearize(red) + 0.7152 * linearize(green) + 0.0722 * linearize(blue);
}

export function contrastRatio(foreground: string, background: string): number {
  const backgroundColor = opaqueColor(parseColor(background));
  const foregroundColor = opaqueColor(parseColor(foreground), backgroundColor);
  const first = relativeLuminance(
    `rgb(${foregroundColor.red} ${foregroundColor.green} ${foregroundColor.blue})`
  );
  const second = relativeLuminance(
    `rgb(${backgroundColor.red} ${backgroundColor.green} ${backgroundColor.blue})`
  );
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

export function blendColors(foreground: string, background: string, opacity: number): string {
  const alpha = Math.max(0, Math.min(1, opacity));
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  const blended = composite({ ...fg, alpha: fg.alpha * alpha }, bg);
  return `#${[blended.red, blended.green, blended.blue]
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function getContrastText(
  background: string,
  options: { light?: string; dark?: string } = {}
): ContrastTextResult {
  const light = options.light ?? CONTRAST_LIGHT_TEXT;
  const dark = options.dark ?? CONTRAST_DARK_TEXT;
  const whiteContrast = contrastRatio(light, background);
  const darkContrast = contrastRatio(dark, background);
  const useLight = whiteContrast >= darkContrast;
  const contrast = useLight ? whiteContrast : darkContrast;
  return {
    color: useLight ? CONTRAST_LIGHT_TEXT : CONTRAST_DARK_TEXT,
    contrastRatio: contrast,
    whiteContrast,
    darkContrast,
    meetsNormalText: contrast >= WCAG_NORMAL_TEXT_CONTRAST,
    meetsLargeText: contrast >= WCAG_LARGE_TEXT_CONTRAST,
  };
}

export function getAccessibleTextColor(background: string): string {
  return getContrastText(background).color;
}
