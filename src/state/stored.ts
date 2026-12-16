import { MACHINE_INFO } from '../plant/catalog';

/** Where each machine's edited program is saved. */
export const programKey = (machine: string) => (machine === 'motor' ? 'sim-program' : `sim-program:${machine}`);
/** Day one at a new plant: ticked items. */
export const DAY_ONE_KEY = 'day-one';

/**
 * What "Erase all progress" removes besides progress itself: every machine's program and the day-one ticks.
 * Settings (name, theme, text size) stay. B-020: only the motor program was removed.
 */
export const erasableKeys = (): string[] => [...MACHINE_INFO.map((m) => programKey(m.id)), DAY_ONE_KEY];

/** When the person last saved a backup file (ISO date). Not erased by "Erase everything": it's about the device. */
export const LAST_BACKUP_KEY = 'last-backup';

/** Whole days since an ISO date; null if there is none or it can't be read. */
export function daysSince(iso: string | undefined | null, now = new Date()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}
