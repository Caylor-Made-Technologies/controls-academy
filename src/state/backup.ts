/**
 * Backup files (Profile → Your data). A backup holds everything the app keeps on the device: progress, every
 * machine's saved program, the day-one ticks and the settings. Progress stays at the top level of the file, as
 * in the first backup format, so files from older versions still restore and older versions can still read the
 * progress in a new file.
 *
 * Restoring never trusts the file: each part is checked on its own and a bad part is skipped, not the whole file.
 */
import { DAY_ONE } from '../content/dayone';
import { validateProgram } from '../features/simulator/edit';
import type { Program } from '../engine/types';
import { MACHINE_INFO } from '../plant/catalog';
import { load, remove, save } from './persist';
import { validatePrefs, type Prefs } from './prefs';
import { validateProgress, type ProgressData } from './progress';
import { DAY_ONE_KEY, programKey } from './stored';
export { daysSince, LAST_BACKUP_KEY } from './stored';

export const BACKUP_APP = 'controls-academy';
/** 2 = progress plus programs, day-one ticks and settings. Files with no `format` are the first (progress-only) kind. */
export const BACKUP_FORMAT = 2;

/** Settings that travel in a backup. Whether the intro screens were seen stays with the device. */
type PortablePrefs = Omit<Prefs, 'onboarded'>;

export interface Backup {
  progress: ProgressData;
  programs: Record<string, Program>;
  dayOne: Record<string, boolean>;
  prefs: PortablePrefs | null;
  exportedAt: string;
  /** 1 for a progress-only file from an older version. */
  format: number;
  /** Machines whose program is in the file but couldn't be read (damaged, or from a newer version). Left alone on restore. */
  skipped: string[];
}

const DAY_ONE_IDS = new Set(DAY_ONE.flatMap((g) => g.items.map((i) => i.id)));

/** Keep only known checklist ids with a boolean value. */
export function cleanDayOne(d: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!d || typeof d !== 'object' || Array.isArray(d)) return out;
  for (const [k, v] of Object.entries(d as Record<string, unknown>)) if (DAY_ONE_IDS.has(k) && typeof v === 'boolean') out[k] = v;
  return out;
}

/** The JSON object written to a backup file. */
export function makeBackup(parts: { progress: ProgressData; programs: Record<string, Program>; dayOne: Record<string, boolean>; prefs: Prefs; now?: Date }): Record<string, unknown> {
  return {
    ...parts.progress,
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: (parts.now ?? new Date()).toISOString(),
    programs: parts.programs,
    dayOne: parts.dayOne,
    prefs: portable(parts.prefs),
  };
}

/** Settings minus whether the intro screens were seen. */
export function portable(p: Prefs): PortablePrefs {
  const out: Partial<Prefs> = { ...p };
  delete out.onboarded;
  return out as PortablePrefs;
}

/**
 * Read an untrusted backup file. Null if it isn't one (progress is the part every backup must have); 'newer' if
 * a later version of the app made it, so this version can't be sure what it holds.
 */
export function readBackup(d: unknown): Backup | null | 'newer' {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const o = d as Record<string, unknown>;
  if (o.app !== undefined && o.app !== BACKUP_APP) return null;
  if (typeof o.format === 'number' && o.format > BACKUP_FORMAT) return 'newer';
  const progress = validateProgress(o);
  if (!progress) return null;
  const at = typeof o.exportedAt === 'string' && !Number.isNaN(Date.parse(o.exportedAt)) ? o.exportedAt.slice(0, 30) : '';
  // The first kind of file holds progress only: anything else in it is ignored, so a restore leaves the rest alone.
  if (o.format !== BACKUP_FORMAT) return { progress, programs: {}, dayOne: {}, prefs: null, exportedAt: at, format: 1, skipped: [] };
  const programs: Record<string, Program> = {};
  const skipped: string[] = [];
  if (o.programs && typeof o.programs === 'object' && !Array.isArray(o.programs)) {
    const src = o.programs as Record<string, unknown>;
    for (const m of MACHINE_INFO) {
      if (!Object.hasOwn(src, m.id) || src[m.id] == null) continue;
      const p = validateProgram(src[m.id]);
      if (p) programs[m.id] = p;
      else skipped.push(m.id);
    }
  }
  const prefs = o.prefs && typeof o.prefs === 'object' && !Array.isArray(o.prefs) ? portable(validatePrefs(o.prefs)) : null;
  return { progress, programs, dayOne: cleanDayOne(o.dayOne), prefs, exportedAt: at, format: BACKUP_FORMAT, skipped };
}

/** The few numbers people recognise their progress by, shown side by side before a restore. */
export function summarize(p: ProgressData) {
  return { xp: p.xp, lessons: Object.keys(p.lessons).length, hunts: Object.keys(p.hunts).length, exams: Object.keys(p.exams).length };
}

/** Saved programs and day-one ticks on this device, for a backup or an undo snapshot. */
export async function loadExtras(): Promise<{ programs: Record<string, Program>; dayOne: Record<string, boolean> }> {
  const programs: Record<string, Program> = {};
  for (const m of MACHINE_INFO) {
    const p = validateProgram(await load(programKey(m.id)));
    if (p) programs[m.id] = p;
  }
  return { programs, dayOne: cleanDayOne(await load(DAY_ONE_KEY)) };
}

/**
 * Put a backup's programs and day-one ticks on the device. Programs the file holds replace the ones here;
 * with `exact`, programs the file lacks are removed too, except ones it holds but couldn't be read (`skipped`).
 */
export async function writeExtras(b: Pick<Backup, 'programs' | 'dayOne'> & { skipped?: string[] }, exact = false): Promise<void> {
  for (const m of MACHINE_INFO) {
    const p = b.programs[m.id];
    if (p) await save(programKey(m.id), p);
    else if (exact && !b.skipped?.includes(m.id)) await remove(programKey(m.id));
  }
  if (exact || Object.keys(b.dayOne).length) await save(DAY_ONE_KEY, b.dayOne);
}
