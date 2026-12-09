import { afterEach, describe, expect, it } from 'vitest';
import { THEMES, applyThemeToDocument } from './themes';
import {
  blendColors,
  contrastRatio,
  getContrastText,
  relativeLuminance,
  WCAG_LARGE_TEXT_CONTRAST,
  WCAG_NORMAL_TEXT_CONTRAST,
} from './themeContrast';

describe('WCAG theme contrast helpers', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style');
    delete document.documentElement.dataset.theme;
  });

  it('calculates the WCAG 2.1 reference luminance and contrast values', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('rgb(255, 255, 255)')).toBe(1);
    expect(contrastRatio('#FFFFFF', '#000000')).toBe(21);
    expect(contrastRatio('#ffffff', 'rgb(0 0 0)')).toBe(21);
  });

  it('parses short/alpha hex and RGB(A) percentages and composites translucent colors', () => {
    expect(relativeLuminance('#fff')).toBe(1);
    expect(relativeLuminance('rgb(100% 100% 100%)')).toBe(1);
    expect(contrastRatio('#000', '#fff')).toBe(21);
    expect(blendColors('rgba(255, 0, 0, 0.5)', '#000000', 1)).toBe('#800000');
    expect(blendColors('#f00', '#000', 0.5)).toBe('#800000');
    expect(() => relativeLuminance('not-a-color')).toThrow('Geçersiz HEX/RGB');
  });

  it('selects the stronger of white and dark text and reports WCAG thresholds', () => {
    const darkSurface = getContrastText('#1d4ed8');
    const lightSurface = getContrastText('#facc15');
    expect(darkSurface.color).toBe('#FFFFFF');
    expect(lightSurface.color).toBe('#0F172A');
    expect(darkSurface.contrastRatio).toBeGreaterThanOrEqual(WCAG_NORMAL_TEXT_CONTRAST);
    expect(lightSurface.contrastRatio).toBeGreaterThanOrEqual(WCAG_LARGE_TEXT_CONTRAST);
  });

  it('installs accessible primary, hover, tint and deep-surface variables for all ten themes', () => {
    expect(THEMES).toHaveLength(10);
    for (const theme of THEMES) {
      applyThemeToDocument(theme.id);
      const root = document.documentElement;
      const expectedAccentRgb = theme.scale[500]
        .slice(1)
        .match(/.{2}/g)
        ?.map((channel) => Number.parseInt(channel, 16))
        .join(' ');
      const primaryText = root.style.getPropertyValue('--accent-contrast-text');
      const hoverColor = root.style.getPropertyValue('--theme-hover');
      const hoverText = root.style.getPropertyValue('--accent-hover-contrast-text');
      const tintText = root.style.getPropertyValue('--accent-tint-contrast-text');
      const deepText = root.style.getPropertyValue('--accent-deep-contrast-text');

      expect(theme.bgApp).toBe('#0B0C0F');
      expect(theme.bgCard).toBe('#17191F');
      expect(root.style.getPropertyValue('--theme-rgb')).toBe(expectedAccentRgb);
      expect(primaryText).toBe(getContrastText(theme.scale[700]).color);
      expect(contrastRatio(primaryText, theme.scale[700])).toBeGreaterThanOrEqual(
        WCAG_NORMAL_TEXT_CONTRAST
      );
      expect(contrastRatio(hoverText, hoverColor)).toBeGreaterThanOrEqual(
        WCAG_NORMAL_TEXT_CONTRAST
      );
      expect(primaryText).toBe(hoverText);
      expect(
        contrastRatio(primaryText, root.style.getPropertyValue('--theme-primary'))
      ).toBeGreaterThanOrEqual(WCAG_NORMAL_TEXT_CONTRAST);
      expect(
        contrastRatio(
          theme.scale[100],
          blendColors(theme.scale[700], theme.bgInner, 0.46)
        )
      ).toBeGreaterThanOrEqual(WCAG_NORMAL_TEXT_CONTRAST);
      expect(contrastRatio(tintText, blendColors(theme.scale[500], theme.bgCard, 0.2))).toBeGreaterThanOrEqual(
        WCAG_NORMAL_TEXT_CONTRAST
      );
      expect(contrastRatio(deepText, blendColors(theme.scale[950], theme.bgSidebar, 0.7))).toBeGreaterThanOrEqual(
        WCAG_NORMAL_TEXT_CONTRAST
      );
      expect(root.dataset.theme).toBe(theme.id);
    }
  });
});
