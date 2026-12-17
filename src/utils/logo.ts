const CUSTOM_LOGO_STORAGE_KEY = 'kobuntimer_custom_logo_v3';
const LEGACY_LOGO_STORAGE_KEYS = ['kobuntimer_custom_logo_v1', 'kobuntimer_custom_logo_v2'];
export const DEFAULT_LOGO_PATH = '/assets/aistudio/___1___1__fdf016a6.png';

function clearLegacyLogos() {
  for (const key of LEGACY_LOGO_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage access issues
    }
  }
}

export function getSiteLogoSrc(): string {
  try {
    clearLegacyLogos();
    const custom = localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY);
    if (custom && custom.startsWith('data:image/')) {
      return custom;
    }
  } catch {
    // ignore storage access issues
  }
  return DEFAULT_LOGO_PATH;
}

export function saveCustomSiteLogo(dataUrl: string): void {
  try {
    clearLegacyLogos();
    if (!dataUrl) {
      localStorage.removeItem(CUSTOM_LOGO_STORAGE_KEY);
    } else {
      localStorage.setItem(CUSTOM_LOGO_STORAGE_KEY, dataUrl);
    }
    window.dispatchEvent(new CustomEvent('kobuntimer:logo-updated'));
  } catch (e) {
    console.warn('Failed to save custom logo:', e);
  }
}

export function hasCustomSiteLogo(): boolean {
  try {
    return Boolean(localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY));
  } catch {
    return false;
  }
}
