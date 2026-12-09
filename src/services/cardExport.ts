import { AppSettings, Tournament, TournamentMatch, TournamentTeam } from '../types/esports';
import { formatDisplayDate } from '../utils/date';
import { ThemeDefinition } from '../themes/themes';
import { blendColors, getAccessibleTextColor } from '../themes/themeContrast';
import { APPLICATION_NAME } from '../constants/brand';

export type CardExportFormat = 'portrait' | 'landscape';

export const CARD_EXPORT_DIMENSIONS: Record<CardExportFormat, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 },
  landscape: { width: 1920, height: 1080 },
};

export type ExportCard =
  | { kind: 'roster'; tournament: Tournament; team: TournamentTeam }
  | { kind: 'match'; tournament: Tournament; match: TournamentMatch };

export interface CardExportBranding {
  settings: AppSettings;
  theme: ThemeDefinition;
  gameBannerImage?: string;
  panX?: number;
  bgOpacity?: number;
}

export type ArenaScene = 'valorant' | 'cs2' | 'league' | 'pubg' | 'efootball' | 'default';

export interface CoverImageRect {
  destinationX: number;
  destinationY: number;
  destinationWidth: number;
  destinationHeight: number;
  overflowX: number;
}

export interface BackgroundOpacitySettings {
  imageAlpha: number;
  scrimTop: number;
  scrimCenter: number;
  scrimBottom: number;
}

export function getBackgroundOpacitySettings(bgOpacity: number): BackgroundOpacitySettings {
  const imageAlpha = Math.min(1, Math.max(0.1, bgOpacity));
  const scrimCenter = 0.52 - imageAlpha * 0.16;
  return {
    imageAlpha,
    scrimTop: Math.min(0.9, scrimCenter + 0.12),
    scrimCenter,
    scrimBottom: Math.min(0.92, scrimCenter + 0.17),
  };
}

export function getCoverImageRect(
  imageWidth: number,
  imageHeight: number,
  targetWidth: number,
  targetHeight: number,
  panX = 0
): CoverImageRect {
  const scale = Math.max(targetWidth / imageWidth, targetHeight / imageHeight);
  const destinationWidth = imageWidth * scale;
  const destinationHeight = imageHeight * scale;
  const overflowX = Math.max(0, destinationWidth - targetWidth);
  const overflowY = Math.max(0, destinationHeight - targetHeight);
  const normalizedPanX = Math.min(1, Math.max(-1, panX));
  return {
    destinationX:
      overflowX === 0 || normalizedPanX === -1
        ? 0
        : -(overflowX * (normalizedPanX + 1)) / 2,
    destinationY: overflowY === 0 ? 0 : -overflowY / 2,
    destinationWidth,
    destinationHeight,
    overflowX,
  };
}

export function getArenaScene(gameName: string): ArenaScene {
  const normalized = gameName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en-US')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (normalized.includes('valorant')) return 'valorant';
  if (normalized.includes('cs2') || normalized.includes('counter strike')) return 'cs2';
  if (
    normalized.includes('league of legends') ||
    normalized.includes('wild rift') ||
    normalized === 'lol'
  ) {
    return 'league';
  }
  if (normalized.includes('pubg')) return 'pubg';
  if (normalized.includes('efootball') || normalized.includes('e football')) return 'efootball';
  return 'default';
}

export interface RosterCardLayout {
  contentX: number;
  contentWidth: number;
  startersTop: number;
  starterRowHeight: number;
  starterGap: number;
  substituteHeaderY: number;
  substituteCardsY: number;
  substituteCardHeight: number;
  substituteColumns: number;
  substituteRows: number;
  substituteGap: number;
}

export interface RosterPlayerRowLayout {
  bodyRight: number;
  roleX: number;
  roleWidth: number;
  nameX: number;
  nameAreaWidth: number;
}

export function getRosterPlayerDisplayName(
  inGameName: string | undefined,
  nickname: string | undefined
): string {
  return inGameName?.trim() || nickname?.trim() || 'Oyuncu (kayıt yok)';
}

export function getRosterCardLayout(
  width: number,
  height: number,
  starterCount: number,
  substituteCount: number
): RosterCardLayout {
  const portrait = height > width;
  const margin = width * 0.065;
  const contentWidth = width - margin * 2;
  const listTop = height * 0.305;
  const listBottom = height * 0.865;
  const substituteColumns = substituteCount
    ? Math.min(substituteCount, portrait ? 2 : 4)
    : 0;
  const substituteRows = substituteColumns
    ? Math.ceil(substituteCount / substituteColumns)
    : 0;
  const substituteGap = Math.max(10, height * 0.012);
  const substituteCardHeight = Math.max(36, Math.min(height * 0.07, width * 0.09));
  const substituteTitleHeight = Math.max(28, height * 0.035);
  const substituteAreaHeight = substituteRows
    ? substituteTitleHeight +
      substituteRows * substituteCardHeight +
      (substituteRows - 1) * substituteGap +
      height * 0.02
    : 0;
  const starterBottom = listBottom - (substituteRows ? substituteAreaHeight + height * 0.012 : 0);
  const starterAreaHeight = Math.max(0, starterBottom - listTop);
  const starterGap = Math.max(8, Math.min(height * 0.014, starterAreaHeight * 0.025));
  const starterRowHeight = starterCount
    ? Math.min(
        height * 0.11,
        Math.max(0, starterAreaHeight - starterGap * (starterCount - 1)) / starterCount
      )
    : 0;
  const usedStarterHeight =
    starterCount * starterRowHeight + Math.max(0, starterCount - 1) * starterGap;
  const startersTop = listTop + Math.max(0, (starterAreaHeight - usedStarterHeight) / 2);
  const substituteHeaderY = starterBottom + height * 0.012;

  return {
    contentX: margin,
    contentWidth,
    startersTop,
    starterRowHeight,
    starterGap,
    substituteHeaderY,
    substituteCardsY: substituteHeaderY + substituteTitleHeight,
    substituteCardHeight,
    substituteColumns,
    substituteRows,
    substituteGap,
  };
}

export function getRosterPlayerRowLayout(
  width: number,
  height: number,
  bodyX: number,
  bodyWidth: number
): RosterPlayerRowLayout {
  const portrait = height > width;
  const horizontalPadding = Math.max(12, height * 0.12);
  const roleWidth = width * (portrait ? 0.18 : 0.16);
  const columnGap = Math.max(10, height * 0.08);
  const bodyRight = bodyX + bodyWidth - horizontalPadding;
  const roleX = bodyRight - roleWidth;
  const nameX = bodyX + horizontalPadding;
  const nameAreaWidth = Math.max(30, roleX - columnGap - nameX);

  return {
    bodyRight,
    roleX,
    roleWidth,
    nameX,
    nameAreaWidth,
  };
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  initialSize: number,
  minimumSize: number,
  weight = 700
): number {
  let size = initialSize;
  while (size > minimumSize) {
    ctx.font = `${weight} ${size}px Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }

    if (line) lines.push(line);
    if (ctx.measureText(word).width <= maxWidth) {
      line = word;
      continue;
    }

    let fragment = '';
    for (const character of word) {
      if (fragment && ctx.measureText(fragment + character).width > maxWidth) {
        lines.push(fragment);
        fragment = character;
      } else {
        fragment += character;
      }
    }
    line = fragment;
  }

  if (line) lines.push(line);
  return lines;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  color: string,
  options: { weight?: number; maxLines?: number; align?: CanvasTextAlign; lineHeight?: number } = {}
): number {
  const weight = options.weight ?? 600;
  ctx.font = `${weight} ${fontSize}px Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = options.align ?? 'left';
  const lines = wrapText(ctx, text, maxWidth).slice(0, options.maxLines ?? 3);
  const lineHeight = options.lineHeight ?? fontSize * 1.25;
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return lines.length * lineHeight;
}

function drawCrown(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.72);
  ctx.lineTo(size * 0.1, size * 0.22);
  ctx.lineTo(size * 0.38, size * 0.48);
  ctx.lineTo(size * 0.5, 0);
  ctx.lineTo(size * 0.64, size * 0.48);
  ctx.lineTo(size * 0.9, size * 0.22);
  ctx.lineTo(size, size * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(0, size * 0.82, size, size * 0.12);
  ctx.restore();
}

async function loadBrandImage(
  dataUrl: string,
  description = 'Kulüp logosu'
): Promise<HTMLImageElement | null> {
  if (!dataUrl) return null;
  const cached = imageCache.get(dataUrl);
  if (cached) return cached;

  const loadPromise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      imageCache.delete(dataUrl);
      reject(new Error(`${description} yüklenemedi.`));
    };
    image.src = dataUrl;
    if (image.complete && image.naturalWidth > 0) resolve(image);
  });
  if (imageCache.size >= 8) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(dataUrl, loadPromise);
  return loadPromise;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function drawBrand(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  settings: AppSettings,
  theme: ThemeDefinition,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.shadowColor = `${theme.scale[500]}66`;
  ctx.shadowBlur = size * 0.18;
  ctx.fillStyle = theme.bgCard;
  ctx.strokeStyle = `${theme.scale[400]}99`;
  ctx.lineWidth = Math.max(2, size * 0.025);
  roundedRect(ctx, x, y, size, size, size * 0.24);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (image) {
    ctx.save();
    roundedRect(ctx, x + 3, y + 3, size - 6, size - 6, size * 0.2);
    ctx.clip();
    const scale = Math.min((size - 12) / image.naturalWidth, (size - 12) / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    ctx.drawImage(image, x + (size - width) / 2, y + (size - height) / 2, width, height);
    ctx.restore();
  } else {
    drawCrown(ctx, x + size * 0.25, y + size * 0.28, size * 0.5, theme.scale[300]);
  }

  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f4f5';
  const clubFont = fitFontSize(ctx, settings.clubName, size * 4.5, size * 0.31, size * 0.17);
  ctx.font = `700 ${clubFont}px Arial, sans-serif`;
  ctx.fillText(settings.clubName.toLocaleUpperCase('tr-TR'), x + size + size * 0.22, y + size * 0.46);
  ctx.fillStyle = theme.scale[400];
  ctx.font = `600 ${Math.max(14, size * 0.16)}px Arial, sans-serif`;
  ctx.fillText(APPLICATION_NAME, x + size + size * 0.22, y + size * 0.72);
}

function drawSpotlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  strength = 0.42
) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawHexagons(ctx: CanvasRenderingContext2D, width: number, height: number, color: string) {
  const size = Math.min(width, height) * 0.022;
  const horizontalStep = size * 1.75;
  const verticalStep = size * 1.52;
  ctx.save();
  ctx.globalAlpha = 0.045;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, size * 0.035);
  for (let row = -1; row < height / verticalStep + 1; row += 1) {
    for (let column = -1; column < width / horizontalStep + 1; column += 1) {
      const centerX = column * horizontalStep + (row % 2) * horizontalStep * 0.5;
      const centerY = row * verticalStep;
      ctx.beginPath();
      for (let point = 0; point < 6; point += 1) {
        const angle = (Math.PI / 3) * point;
        const x = centerX + Math.cos(angle) * size;
        const y = centerY + Math.sin(angle) * size;
        if (point === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawValorantArena(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const extent = Math.max(width, height);
  const drawBeam = (color: string, offset: number, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = extent * 0.075;
    ctx.lineCap = 'butt';
    const beam = ctx.createLinearGradient(width * 0.95, height * 0.04, width * 0.08, height * 0.96);
    beam.addColorStop(0, 'rgba(0, 0, 0, 0)');
    beam.addColorStop(0.48, color);
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.strokeStyle = beam;
    ctx.beginPath();
    ctx.moveTo(width * (0.95 - offset), height * 0.02);
    ctx.lineTo(width * (0.08 - offset), height * 0.98);
    ctx.stroke();
    ctx.restore();
  };
  drawBeam('#FF4655', 0, 0.27);
  drawBeam('#9DEBFF', -0.15, 0.18);
  drawSpotlight(ctx, width * 0.86, height * 0.14, extent * 0.38, '#FF4655', 0.13);

  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = '#BDEEFF';
  ctx.lineWidth = Math.max(1, extent * 0.0012);
  const centerX = width * 0.76;
  const centerY = height * 0.72;
  for (let ring = 1; ring <= 5; ring += 1) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, extent * ring * 0.055, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(centerX - extent * 0.3, centerY);
  ctx.lineTo(centerX + extent * 0.3, centerY);
  ctx.moveTo(centerX, centerY - extent * 0.3);
  ctx.lineTo(centerX, centerY + extent * 0.3);
  ctx.stroke();
  ctx.restore();
}

function drawCs2Arena(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const extent = Math.max(width, height);
  drawSpotlight(ctx, width * 0.12, height * 0.03, extent * 0.72, '#DE9B35', 0.34);
  drawSpotlight(ctx, width * 0.9, height * 0.02, extent * 0.68, '#F5B34E', 0.24);
  drawHexagons(ctx, width, height, '#D8DDE2');
  ctx.save();
  ctx.globalAlpha = 0.045;
  ctx.strokeStyle = '#F0B85A';
  ctx.lineWidth = Math.max(1, extent * 0.001);
  for (let index = 0; index < 18; index += 1) {
    const y = height * (0.18 + index * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y - width * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLeagueArena(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const extent = Math.max(width, height);
  drawSpotlight(ctx, width * 0.25, height * 0.32, extent * 0.55, '#C89B3C', 0.34);
  drawSpotlight(ctx, width * 0.78, height * 0.56, extent * 0.48, '#0AC8B9', 0.25);
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#C89B3C';
  ctx.lineWidth = Math.max(2, extent * 0.0014);
  const inset = extent * 0.08;
  ctx.beginPath();
  ctx.moveTo(inset, height * 0.25);
  ctx.lineTo(inset, inset);
  ctx.lineTo(width * 0.34, inset);
  ctx.moveTo(width - inset, height * 0.75);
  ctx.lineTo(width - inset, height - inset);
  ctx.lineTo(width * 0.66, height - inset);
  ctx.stroke();
  ctx.strokeStyle = '#0AC8B9';
  ctx.globalAlpha = 0.08;
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.7);
  ctx.lineTo(width * 0.92, height * 0.3);
  ctx.moveTo(width * 0.12, height * 0.78);
  ctx.lineTo(width * 0.88, height * 0.22);
  ctx.stroke();
  ctx.restore();
}

function drawPubgArena(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const extent = Math.max(width, height);
  const horizon = height * 0.67;
  const glow = ctx.createLinearGradient(0, horizon - height * 0.14, 0, horizon + height * 0.1);
  glow.addColorStop(0, 'rgba(242, 169, 0, 0)');
  glow.addColorStop(0.55, 'rgba(242, 169, 0, 0.22)');
  glow.addColorStop(1, 'rgba(242, 169, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, horizon - height * 0.14, width, height * 0.24);
  drawSpotlight(ctx, width * 0.52, horizon, extent * 0.62, '#F2A900', 0.15);

  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = '#D6D7B5';
  ctx.lineWidth = Math.max(1, extent * 0.001);
  for (let line = 0; line < 13; line += 1) {
    const baseY = height * (0.12 + line * 0.065);
    ctx.beginPath();
    for (let step = 0; step <= 24; step += 1) {
      const x = (width * step) / 24;
      const y = baseY + Math.sin(step * 0.52 + line * 0.78) * extent * (0.006 + line * 0.00035);
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawEfootballArena(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const extent = Math.max(width, height);
  drawSpotlight(ctx, width * 0.04, height * 0.02, extent * 0.8, '#B8F4D1', 0.28);
  drawSpotlight(ctx, width * 0.96, height * 0.02, extent * 0.8, '#6FC5FF', 0.27);
  ctx.save();
  ctx.globalAlpha = 0.075;
  ctx.strokeStyle = '#C6F5E0';
  ctx.lineWidth = Math.max(2, extent * 0.0015);
  const fieldX = width * 0.12;
  const fieldY = height * 0.32;
  const fieldWidth = width * 0.76;
  const fieldHeight = height * 0.46;
  ctx.strokeRect(fieldX, fieldY, fieldWidth, fieldHeight);
  ctx.beginPath();
  ctx.moveTo(width / 2, fieldY);
  ctx.lineTo(width / 2, fieldY + fieldHeight);
  ctx.ellipse(width / 2, height / 2, fieldHeight * 0.17, fieldHeight * 0.17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(fieldX, height * 0.43, fieldWidth * 0.13, height * 0.14);
  ctx.strokeRect(fieldX + fieldWidth * 0.87, height * 0.43, fieldWidth * 0.13, height * 0.14);
  ctx.restore();
}

function drawDefaultArena(ctx: CanvasRenderingContext2D, width: number, height: number, theme: ThemeDefinition) {
  const extent = Math.max(width, height);
  drawSpotlight(ctx, width * 0.18, height * 0.12, extent * 0.72, theme.scale[500], 0.31);
  drawSpotlight(ctx, width * 0.84, height * 0.16, extent * 0.68, theme.scale[300], 0.2);
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: ThemeDefinition,
  gameName: string,
  bannerImage: HTMLImageElement | null,
  panX: number,
  bgOpacity: number
) {
  const scene = getArenaScene(gameName);
  const baseColor: Record<ArenaScene, string> = {
    valorant: '#101317',
    cs2: '#111416',
    league: '#091428',
    pubg: '#171A17',
    efootball: '#071713',
    default: theme.bgApp,
  };
  const middleColor: Record<ArenaScene, string> = {
    valorant: '#18191D',
    cs2: '#1A1B1B',
    league: '#0B1B2F',
    pubg: '#20221D',
    efootball: '#0A201B',
    default: theme.bgCard,
  };
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, baseColor[scene]);
  gradient.addColorStop(0.55, middleColor[scene]);
  gradient.addColorStop(1, theme.bgInner);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  if (bannerImage) {
    const source = getCoverImageRect(
      bannerImage.naturalWidth,
      bannerImage.naturalHeight,
      width,
      height,
      panX
    );
    const opacitySettings = getBackgroundOpacitySettings(bgOpacity);
    ctx.save();
    ctx.globalAlpha = opacitySettings.imageAlpha;
    ctx.drawImage(
      bannerImage,
      source.destinationX,
      source.destinationY,
      source.destinationWidth,
      source.destinationHeight
    );
    ctx.restore();

    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, `rgba(3, 5, 9, ${opacitySettings.scrimTop})`);
    scrim.addColorStop(0.48, `rgba(3, 5, 9, ${opacitySettings.scrimCenter})`);
    scrim.addColorStop(1, `rgba(3, 5, 9, ${opacitySettings.scrimBottom})`);
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else {
    switch (scene) {
      case 'valorant':
        drawValorantArena(ctx, width, height);
        break;
      case 'cs2':
        drawCs2Arena(ctx, width, height);
        break;
      case 'league':
        drawLeagueArena(ctx, width, height);
        break;
      case 'pubg':
        drawPubgArena(ctx, width, height);
        break;
      case 'efootball':
        drawEfootballArena(ctx, width, height);
        break;
      default:
        drawDefaultArena(ctx, width, height, theme);
    }
  }

  ctx.save();
  if (!bannerImage) {
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.18,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vignette.addColorStop(0, 'rgba(3, 5, 9, 0.12)');
    vignette.addColorStop(1, 'rgba(3, 5, 9, 0.58)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(4, 6, 10, 0.16)';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  const signatureColor = getRosterAccent(gameName, theme);
  drawSpotlight(
    ctx,
    width * 0.94,
    height * 0.08,
    Math.min(width, height) * 0.42,
    signatureColor,
    0.2
  );
  drawSpotlight(
    ctx,
    width * 0.06,
    height * 0.94,
    Math.min(width, height) * 0.36,
    theme.scale[400],
    0.14
  );
  if (bannerImage) {
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.24,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  const margin = width * 0.065;
  ctx.strokeStyle = `${theme.scale[500]}88`;
  ctx.lineWidth = Math.max(2, width * 0.002);
  roundedRect(ctx, margin, margin, width - margin * 2, height - margin * 2, width * 0.025);
  ctx.stroke();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: ThemeDefinition
) {
  const margin = width * 0.09;
  const y = height * 0.94;
  ctx.fillStyle = theme.scale[400];
  ctx.fillRect(margin, y - height * 0.035, width - margin * 2, Math.max(2, height * 0.002));
  ctx.fillStyle = '#d4d4d8';
  ctx.font = `600 ${Math.max(16, width * 0.017)}px Arial, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('Yapımcı: Ayazesd', margin, y);
  ctx.textAlign = 'right';
  ctx.fillText(APPLICATION_NAME, width - margin, y);
  ctx.textAlign = 'left';
}

function drawRosterFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: AppSettings,
  theme: ThemeDefinition
) {
  const y = height * 0.92;
  const margin = width * 0.065;
  ctx.save();
  ctx.strokeStyle = `${theme.scale[400]}88`;
  ctx.lineWidth = Math.max(2, width * 0.0015);
  ctx.beginPath();
  ctx.moveTo(margin, y - height * 0.033);
  ctx.lineTo(width - margin, y - height * 0.033);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#E5E7EB';
  ctx.font = `700 ${Math.max(16, Math.min(height * 0.021, width * 0.022))}px Arial, sans-serif`;
  ctx.fillText(settings.clubName.toLocaleUpperCase('tr-TR'), width / 2, y, width * 0.82);
  ctx.fillStyle = theme.scale[300];
  ctx.font = `500 ${Math.max(13, Math.min(height * 0.015, width * 0.016))}px Arial, sans-serif`;
  ctx.fillText('Yapımcı: Ayazesd', width / 2, height * 0.96, width * 0.6);
  ctx.restore();
}

function participantNameMap(tournament: Tournament): Map<string, string> {
  return new Map(
    tournament.participants.map((participant) => [
      participant.playerId,
      participant.playerSnapshot.nickname,
    ])
  );
}

function drawRosterLogo(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  theme: ThemeDefinition,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.shadowColor = `${theme.scale[500]}66`;
  ctx.shadowBlur = size * 0.18;
  ctx.fillStyle = theme.bgCard;
  ctx.strokeStyle = `${theme.scale[400]}99`;
  ctx.lineWidth = Math.max(2, size * 0.025);
  roundedRect(ctx, x, y, size, size, size * 0.24);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (image) {
    ctx.save();
    roundedRect(ctx, x + 3, y + 3, size - 6, size - 6, size * 0.2);
    ctx.clip();
    const scale = Math.min((size - 12) / image.naturalWidth, (size - 12) / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    ctx.drawImage(
      image,
      x + (size - imageWidth) / 2,
      y + (size - imageHeight) / 2,
      imageWidth,
      imageHeight
    );
    ctx.restore();
  } else {
    drawCrown(ctx, x + size * 0.25, y + size * 0.28, size * 0.5, theme.scale[300]);
  }
  ctx.restore();
}

function traceChamferedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  cut: number,
  cutTopLeft = false,
  cutBottomRight = false
) {
  ctx.beginPath();
  ctx.moveTo(x + (cutTopLeft ? cut : 0), y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + height - (cutBottomRight ? cut : 0));
  if (cutBottomRight) ctx.lineTo(x + width - cut, y + height);
  ctx.lineTo(x, y + height);
  if (cutTopLeft) ctx.lineTo(x, y + cut);
  ctx.closePath();
}

function getRosterAccent(gameName: string, theme: ThemeDefinition): string {
  const scene = getArenaScene(gameName);
  return {
    valorant: '#FF4655',
    cs2: '#DE9B35',
    league: '#0AC8B9',
    pubg: '#F2A900',
    efootball: '#35B779',
    default: theme.scale[400],
  }[scene];
}

function drawRosterSectionTitle(
  ctx: CanvasRenderingContext2D,
  width: number,
  y: number
) {
  const centerX = width / 2;
  const fontSize = Math.max(22, Math.min(width * 0.044, 48));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `800 ${fontSize}px Arial, sans-serif`;
  ctx.fillStyle = '#F4F4F5';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = fontSize * 0.22;
  ctx.fillText('AS KADRO', centerX, y);
  ctx.shadowBlur = 0;

  const labelWidth = ctx.measureText('AS KADRO').width;
  const chevrons = '>>>>>';
  const chevronWidth = ctx.measureText(chevrons).width;
  const gap = fontSize * 0.48;
  ctx.fillStyle = '#D6B56D';
  ctx.fillText(chevrons, centerX - labelWidth / 2 - gap - chevronWidth / 2, y);
  ctx.fillText('<<<<<', centerX + labelWidth / 2 + gap + chevronWidth / 2, y);
  ctx.strokeStyle = 'rgba(214, 181, 109, 0.55)';
  ctx.lineWidth = Math.max(1, width * 0.0012);
  ctx.beginPath();
  ctx.moveTo(width * 0.065, y - fontSize * 0.35);
  ctx.lineTo(centerX - labelWidth / 2 - chevronWidth - gap * 1.8, y - fontSize * 0.35);
  ctx.moveTo(centerX + labelWidth / 2 + chevronWidth + gap * 1.8, y - fontSize * 0.35);
  ctx.lineTo(width * 0.935, y - fontSize * 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawRosterPlayerRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  nickname: string,
  role: string,
  isCaptain: boolean,
  accent: string,
  portrait: boolean
) {
  const accentWidth = Math.max(12, width * 0.018);
  const accentGap = Math.max(8, width * 0.012);
  const bodyX = x + accentWidth + accentGap;
  const bodyWidth = width - accentWidth - accentGap;
  const cut = Math.min(height * 0.22, width * 0.025);
  const accentGradient = ctx.createLinearGradient(x, y, x + accentWidth, y + height);
  accentGradient.addColorStop(0, blendColors(accent, '#FFFFFF', 0.16));
  accentGradient.addColorStop(0.52, accent);
  accentGradient.addColorStop(1, blendColors(accent, '#10141D', 0.18));

  ctx.save();
  ctx.shadowColor = `${accent}55`;
  ctx.shadowBlur = height * 0.08;
  ctx.fillStyle = 'rgba(12, 18, 30, 0.82)';
  traceChamferedRect(ctx, bodyX, y, bodyWidth, height, cut, false, true);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1.5, height * 0.018);
  ctx.shadowColor = `${accent}99`;
  ctx.shadowBlur = height * 0.08;
  ctx.strokeStyle = `${accent}CC`;
  traceChamferedRect(ctx, bodyX, y, bodyWidth, height, cut, false, true);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.save();
  ctx.shadowColor = `${accent}CC`;
  ctx.shadowBlur = height * 0.2;
  ctx.fillStyle = accentGradient;
  traceChamferedRect(ctx, x, y, accentWidth, height, cut, true, false);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  const rowLayout = getRosterPlayerRowLayout(width, height, bodyX, bodyWidth);
  const { bodyRight, roleWidth, nameX, nameAreaWidth } = rowLayout;
  const verticalCenter = y + height / 2;
  const nameFont = Math.max(
    16,
    Math.min(height * 0.42, width * (portrait ? 0.034 : 0.027))
  );
  const badgeWidth = isCaptain ? Math.min(nameAreaWidth * 0.34, height * 1.7) : 0;
  const nameWidth = Math.max(30, nameAreaWidth - badgeWidth - (isCaptain ? height * 0.12 : 0));
  const fittedNameSize = fitFontSize(
    ctx,
    nickname.toLocaleUpperCase('tr-TR'),
    nameWidth,
    nameFont,
    Math.max(15, height * 0.2),
    800
  );
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = Math.max(4, height * 0.07);
  ctx.font = `800 ${fittedNameSize}px Arial, sans-serif`;
  ctx.fillText(nickname.toLocaleUpperCase('tr-TR'), nameX, verticalCenter, nameWidth);
  ctx.shadowBlur = 0;

  if (isCaptain) {
    const badgeX = nameX + nameWidth + height * 0.1;
    const badgeHeight = height * 0.52;
    const badgeY = verticalCenter - badgeHeight / 2;
    const badgeBackground = blendColors(accent, '#10141D', 0.42);
    ctx.fillStyle = badgeBackground;
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.5, height * 0.014);
    roundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, badgeHeight * 0.3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = getAccessibleTextColor(badgeBackground);
    const badgeFont = fitFontSize(
      ctx,
      '★ KAPTAN',
      badgeWidth - height * 0.18,
      Math.max(13, height * 0.22),
      11,
      800
    );
    ctx.font = `800 ${badgeFont}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('★ KAPTAN', badgeX + badgeWidth / 2, verticalCenter);
  }

  if (role.trim()) {
    const roleText = role.toLocaleUpperCase('tr-TR');
    const roleFont = fitFontSize(
      ctx,
      roleText,
      roleWidth,
      Math.max(15, height * 0.27),
      12,
      800
    );
    ctx.font = `800 ${roleFont}px Arial, sans-serif`;
    ctx.fillStyle = '#E5E7EB';
    ctx.textAlign = 'right';
    ctx.fillText(roleText, bodyRight, verticalCenter, roleWidth);
  }
  ctx.restore();
}

function drawRosterSubstitute(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  nickname: string,
  accent: string
) {
  const cut = Math.min(height * 0.24, width * 0.035);
  ctx.save();
  ctx.fillStyle = 'rgba(12, 18, 30, 0.82)';
  ctx.strokeStyle = `${accent}AA`;
  ctx.lineWidth = Math.max(1.5, height * 0.018);
  ctx.shadowColor = `${accent}77`;
  ctx.shadowBlur = height * 0.1;
  traceChamferedRect(ctx, x, y, width, height, cut, true, true);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = accent;
  ctx.fillRect(x, y + height * 0.15, Math.max(4, width * 0.012), height * 0.7);
  const fontSize = fitFontSize(
    ctx,
    nickname.toLocaleUpperCase('tr-TR'),
    width - height * 0.44,
    Math.max(14, height * 0.3),
    12,
    700
  );
  ctx.font = `700 ${fontSize}px Arial, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(nickname.toLocaleUpperCase('tr-TR'), x + height * 0.22, y + height / 2, width - height * 0.44);
  ctx.restore();
}

function drawRosterCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: Extract<ExportCard, { kind: 'roster' }>,
  image: HTMLImageElement | null,
  settings: AppSettings,
  theme: ThemeDefinition
) {
  const { tournament, team } = card;
  const portrait = height > width;
  const nameMap = participantNameMap(tournament);
  const participantMap = new Map(
    tournament.participants.map((participant) => [participant.playerId, participant])
  );
  const starters = team.starters.map((id) => {
    const participant = participantMap.get(id);
    const snapshot = participant?.playerSnapshot;
    return {
      nickname: getRosterPlayerDisplayName(
        snapshot?.gameProfile?.inGameName,
        snapshot?.nickname || nameMap.get(id)
      ),
      role: snapshot?.gameProfile?.primaryRole || '',
      isCaptain: team.captainPlayerId === id,
    };
  });
  const substitutes = team.substitutes.map((id) => {
    const snapshot = participantMap.get(id)?.playerSnapshot;
    return getRosterPlayerDisplayName(
      snapshot?.gameProfile?.inGameName,
      snapshot?.nickname || nameMap.get(id)
    );
  });
  const accent = getRosterAccent(tournament.gameSnapshot.name, theme);
  const layout = getRosterCardLayout(width, height, starters.length, substitutes.length);
  const logoSize = Math.min(width * 0.06, height * 0.095);
  const logoX = layout.contentX;
  const logoY = height * 0.055;
  drawRosterLogo(ctx, image, theme, logoX, logoY, logoSize);

  const clubX = logoX + logoSize + width * 0.015;
  const clubWidth = width * 0.19;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F4F4F5';
  const clubFont = fitFontSize(
    ctx,
    settings.clubName.toLocaleUpperCase('tr-TR'),
    clubWidth,
    Math.max(17, logoSize * 0.29),
    Math.max(13, logoSize * 0.18),
    800
  );
  ctx.font = `800 ${clubFont}px Arial, sans-serif`;
  ctx.fillText(
    settings.clubName.toLocaleUpperCase('tr-TR'),
    clubX,
    logoY + logoSize * 0.43,
    clubWidth
  );

  const tournamentWidth = width * 0.31;
  const tournamentFont = fitFontSize(
    ctx,
    tournament.name.toLocaleUpperCase('tr-TR'),
    tournamentWidth,
    Math.max(21, logoSize * 0.36),
    Math.max(16, logoSize * 0.26),
    800
  );
  ctx.textAlign = 'center';
  ctx.font = `800 ${tournamentFont}px Arial, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = logoSize * 0.08;
  ctx.fillText(
    tournament.name.toLocaleUpperCase('tr-TR'),
    width / 2,
    logoY + logoSize * 0.43,
    tournamentWidth
  );
  ctx.shadowBlur = 0;

  const gameBadgeWidth = width * 0.2;
  const gameBadgeHeight = logoSize * 0.72;
  const gameBadgeX = width - layout.contentX - gameBadgeWidth;
  const gameBadgeY = logoY + logoSize * 0.14;
  const badgeCut = gameBadgeHeight * 0.22;
  ctx.fillStyle = 'rgba(12, 18, 30, 0.86)';
  ctx.strokeStyle = `${accent}CC`;
  ctx.lineWidth = Math.max(2, logoSize * 0.025);
  traceChamferedRect(ctx, gameBadgeX, gameBadgeY, gameBadgeWidth, gameBadgeHeight, badgeCut, true, true);
  ctx.fill();
  ctx.stroke();
  const gameName = tournament.gameSnapshot.name.toLocaleUpperCase('tr-TR');
  const gameFont = fitFontSize(
    ctx,
    gameName,
    gameBadgeWidth - logoSize * 0.24,
    Math.max(14, logoSize * 0.25),
    11,
    800
  );
  ctx.font = `800 ${gameFont}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F4F4F5';
  ctx.fillText(gameName, gameBadgeX + gameBadgeWidth / 2, logoY + logoSize / 2, gameBadgeWidth - logoSize * 0.24);

  const teamTitle = team.name.toLocaleUpperCase('tr-TR');
  const titleY = height * 0.197;
  const titleSize = fitFontSize(
    ctx,
    teamTitle,
    width * 0.84,
    Math.min(height * 0.105, width * 0.09),
    Math.max(28, height * 0.045),
    900
  );
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${titleSize}px Arial, sans-serif`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = titleSize * 0.28;
  ctx.shadowOffsetY = titleSize * 0.08;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(teamTitle, width / 2, titleY, width * 0.84);
  ctx.restore();

  drawRosterSectionTitle(ctx, width, height * 0.264);
  if (!starters.length) {
    ctx.fillStyle = '#D4D4D8';
    ctx.font = `600 ${Math.max(18, height * 0.025)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Henüz ana kadroya oyuncu eklenmedi', width / 2, height * 0.57);
  }

  starters.forEach((starter, index) => {
    const rowY = layout.startersTop + index * (layout.starterRowHeight + layout.starterGap);
    drawRosterPlayerRow(
      ctx,
      layout.contentX,
      rowY,
      layout.contentWidth,
      layout.starterRowHeight,
      starter.nickname,
      starter.role,
      starter.isCaptain,
      accent,
      portrait
    );
  });

  if (substitutes.length) {
    const titleY = layout.substituteHeaderY + Math.max(20, height * 0.023);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.max(18, Math.min(height * 0.03, width * 0.035))}px Arial, sans-serif`;
    ctx.fillStyle = '#D6B56D';
    ctx.fillText('>>>  YEDEKLER  <<<', width / 2, titleY);
    ctx.restore();

    const chipGap = Math.max(10, width * 0.012);
    const chipWidth =
      (layout.contentWidth - chipGap * (layout.substituteColumns - 1)) /
      layout.substituteColumns;
    substitutes.forEach((nickname, index) => {
      const column = index % layout.substituteColumns;
      const row = Math.floor(index / layout.substituteColumns);
      drawRosterSubstitute(
        ctx,
        layout.contentX + column * (chipWidth + chipGap),
        layout.substituteCardsY + row * (layout.substituteCardHeight + layout.substituteGap),
        chipWidth,
        layout.substituteCardHeight,
        nickname,
        accent
      );
    });
  }
}

function matchStatusLabel(status: TournamentMatch['status']): string {
  return {
    scheduled: 'PLANLANDI',
    live: 'CANLI',
    completed: 'TAMAMLANDI',
    cancelled: 'İPTAL EDİLDİ',
  }[status];
}

function drawMatchCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: Extract<ExportCard, { kind: 'match' }>,
  image: HTMLImageElement | null,
  settings: AppSettings,
  theme: ThemeDefinition
) {
  const { tournament, match } = card;
  const margin = width * 0.09;
  const logoSize = width * (height > width ? 0.105 : 0.09);
  drawBrand(ctx, image, settings, theme, margin, height * 0.11, logoSize);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.scale[300];
  ctx.font = `700 ${Math.max(18, width * 0.018)}px Arial, sans-serif`;
  ctx.fillText(tournament.name.toLocaleUpperCase('tr-TR'), width - margin, height * 0.15, width * 0.46);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = `600 ${Math.max(15, width * 0.014)}px Arial, sans-serif`;
  ctx.fillText(match.roundLabel || 'TURNUVA MAÇI', width - margin, height * 0.19);

  const teamA = tournament.teams.find((team) => team.id === match.teamAId)?.name || match.teamASnapshotName;
  const teamB = tournament.teams.find((team) => team.id === match.teamBId)?.name || match.teamBSnapshotName;
  const hasScores = match.scoreA !== null && match.scoreA !== undefined &&
    match.scoreB !== null && match.scoreB !== undefined;
  const centerY = height * 0.51;
  const teamWidth = width * 0.34;
  const titleSize = Math.max(27, Math.min(width * 0.047, height * 0.09));

  ctx.textAlign = 'center';
  drawWrappedText(ctx, teamA, width * 0.25, centerY - height * 0.085, teamWidth, titleSize, '#fafafa', {
    weight: 800, maxLines: 3, align: 'center', lineHeight: titleSize * 1.08,
  });
  drawWrappedText(ctx, teamB, width * 0.75, centerY - height * 0.085, teamWidth, titleSize, '#fafafa', {
    weight: 800, maxLines: 3, align: 'center', lineHeight: titleSize * 1.08,
  });

  const scoreBackground = blendColors(theme.scale[500], theme.bgCard, 0.14);
  ctx.fillStyle = scoreBackground;
  ctx.strokeStyle = `${theme.scale[400]}99`;
  ctx.lineWidth = Math.max(2, width * 0.002);
  roundedRect(ctx, width * 0.395, centerY - height * 0.08, width * 0.21, height * 0.16, height * 0.035);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hasScores ? getAccessibleTextColor(scoreBackground) : '#f4f4f5';
  ctx.font = `800 ${Math.max(32, width * (hasScores ? 0.055 : 0.045))}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(hasScores ? `${match.scoreA}  -  ${match.scoreB}` : 'VS', width / 2, centerY + height * 0.018);

  const status = matchStatusLabel(match.status);
  const statusY = height * 0.72;
  const statusBackground = blendColors(theme.scale[500], theme.bgCard, 0.2);
  ctx.fillStyle = statusBackground;
  ctx.strokeStyle = `${theme.scale[400]}99`;
  roundedRect(ctx, width / 2 - width * 0.11, statusY, width * 0.22, height * 0.05, height * 0.025);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = getAccessibleTextColor(statusBackground);
  ctx.font = `700 ${Math.max(17, width * 0.018)}px Arial, sans-serif`;
  ctx.fillText(status, width / 2, statusY + height * 0.034);

  const schedule = [match.matchDate && formatDisplayDate(match.matchDate), match.matchTime]
    .filter(Boolean)
    .join('  •  ');
  if (schedule) {
    ctx.fillStyle = '#d4d4d8';
    ctx.font = `600 ${Math.max(18, width * 0.021)}px Arial, sans-serif`;
    ctx.fillText(schedule, width / 2, height * 0.83, width * 0.76);
  }
}

export async function renderPngCard(
  canvas: HTMLCanvasElement,
  card: ExportCard,
  format: CardExportFormat,
  branding: CardExportBranding
): Promise<void> {
  const { width, height } = CARD_EXPORT_DIMENSIONS[format];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('PNG kartı oluşturmak için Canvas 2D desteği kullanılamıyor.');

  const [image, gameBanner] = await Promise.all([
    loadBrandImage(branding.settings.profileImageDataUrl),
    loadBrandImage(branding.gameBannerImage || '', 'Oyun arka plan görseli'),
  ]);
  drawBackground(
    ctx,
    width,
    height,
    branding.theme,
    card.tournament.gameSnapshot.name,
    gameBanner,
    branding.panX ?? 0,
    branding.bgOpacity ?? 0.35
  );
  if (card.kind === 'roster') {
    drawRosterCard(ctx, width, height, card, image, branding.settings, branding.theme);
    drawRosterFooter(ctx, width, height, branding.settings, branding.theme);
  } else {
    drawMatchCard(ctx, width, height, card, image, branding.settings, branding.theme);
    drawFooter(ctx, width, height, branding.theme);
  }
}

export function createCardFilename(card: ExportCard, format: CardExportFormat): string {
  const label = card.kind === 'roster' ? card.team.name : `${card.match.teamASnapshotName}-${card.match.teamBSnapshotName}`;
  const slug = label
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `${card.kind === 'roster' ? 'kadro' : 'mac'}-${slug || 'kart'}-${format}.png`;
}
