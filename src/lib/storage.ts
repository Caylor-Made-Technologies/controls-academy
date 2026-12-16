/**
 * Asking the browser to keep this app's saved data (navigator.storage.persist). Without it, browsers may clear
 * a site's data when the device runs low on space or the site goes unused for a while; Safari grants it mostly
 * to Home Screen apps. Asking never shows a prompt in Chrome or Safari; Firefox may ask once, so the app only
 * asks on its own when it runs as an installed app, and otherwise when the person taps the button in Profile.
 */
export type StorageStatus = 'protected' | 'at-risk' | 'unknown';

interface StorageLike { persisted?: () => Promise<boolean>; persist?: () => Promise<boolean> }

const api = (): StorageLike | undefined => (typeof navigator !== 'undefined' ? (navigator.storage as StorageLike | undefined) : undefined);

export async function storageStatus(s: StorageLike | undefined = api()): Promise<StorageStatus> {
  if (!s?.persisted) return 'unknown';
  try { return (await s.persisted()) ? 'protected' : 'at-risk'; } catch { return 'unknown'; }
}

export async function requestPersist(s: StorageLike | undefined = api()): Promise<StorageStatus> {
  if (!s?.persist) return 'unknown';
  try { return (await s.persist()) ? 'protected' : 'at-risk'; } catch { return 'unknown'; }
}

/** True when opened from the home screen or as an installed app, where browsers grant persistence quietly. */
export function isInstalled(): boolean {
  try {
    return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  } catch { return false; }
}

/** On start: if installed and not yet protected, ask quietly. Never throws. */
export async function persistIfInstalled(): Promise<void> {
  if (!isInstalled()) return;
  if ((await storageStatus()) === 'at-risk') await requestPersist();
}
