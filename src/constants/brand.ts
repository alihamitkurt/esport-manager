const configuredPlatformLogo = import.meta.env.VITE_PLATFORM_LOGO_URL?.trim() || '';

function isSafeLogoUrl(value: string): boolean {
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export const PLATFORM_BRAND = {
  name: import.meta.env.VITE_PLATFORM_NAME?.trim() || 'esport-manager',
  description:
    import.meta.env.VITE_PLATFORM_DESCRIPTION?.trim() ||
    'E-spor topluluklarını, oyuncuları ve rekabeti bir araya getiren platform.',
  logoUrl: isSafeLogoUrl(configuredPlatformLogo)
    ? configuredPlatformLogo
    : '/logo/android-chrome-512x512.png',
} as const;

export const APPLICATION_NAME = PLATFORM_BRAND.name;
