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

const configuredPlatformName = import.meta.env.VITE_PLATFORM_NAME?.trim() || '';
const normalizedPlatformName = configuredPlatformName.toLocaleLowerCase('en-US') === 'esport-manager'
  ? 'eSport Manager'
  : configuredPlatformName;

const defaultPlatformDescription =
  'E-spor organizasyonlarını, oyuncuları, takımları ve turnuvaları bir araya getiren platform.';
const configuredPlatformDescription = import.meta.env.VITE_PLATFORM_DESCRIPTION?.trim() || '';
const normalizedPlatformDescription =
  configuredPlatformDescription === 'E-spor topluluklarını, oyuncuları ve rekabeti bir araya getiren platform.'
    ? defaultPlatformDescription
    : configuredPlatformDescription;

export const PLATFORM_BRAND = {
  name: normalizedPlatformName || 'eSport Manager',
  description: normalizedPlatformDescription || defaultPlatformDescription,
  logoUrl: isSafeLogoUrl(configuredPlatformLogo)
    ? configuredPlatformLogo
    : '/logo/android-chrome-512x512.png',
} as const;

export const APPLICATION_NAME = PLATFORM_BRAND.name;
