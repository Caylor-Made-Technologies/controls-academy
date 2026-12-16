import { describe, expect, it } from 'vitest';
import { BACKUP_APP, BACKUP_FORMAT, cleanDayOne, loadExtras, makeBackup, portable, readBackup, summarize, writeExtras } from '../../src/state/backup';
import { load, save } from '../../src/state/persist';
import { DEFAULT_PREFS } from '../../src/state/prefs';
import { EMPTY, type ProgressData } from '../../src/state/progress';
import { daysSince, programKey } from '../../src/state/stored';
import { LESSONS } from '../../src/content';
import { DAY_ONE } from '../../src/content/dayone';
import type { Program } from '../../src/engine/types';

const lesson = LESSONS[0].id;
const progress: ProgressData = { ...EMPTY, xp: 420, lessons: { [lesson]: { score: 3, total: 4, taskDone: true, at: '2026-12-01' } }, days: ['2026-12-01'] };
const program: Program = { name: 'Seal-in', main: 'MainRoutine', tags: [{ name: 'Start', type: 'BOOL' }], routines: [{ name: 'MainRoutine', rungs: [{ id: 'r1', elems: [{ kind: 'instr', id: 'e1', op: 'XIC', args: ['Start'] }] }] }] };
const tick = DAY_ONE[0].items[0].id;

/** readBackup for a file that must read as a backup. */
function read(d: unknown) {
  const b = readBackup(d);
  if (!b || b === 'newer') throw new Error('expected a backup');
  return b;
}

describe('backup files', () => {
  it('a new backup round-trips: progress, programs, day-one ticks and settings', () => {
    const file = JSON.parse(JSON.stringify(makeBackup({ progress, programs: { motor: program, tank: program }, dayOne: { [tick]: true }, prefs: { ...DEFAULT_PREFS, name: 'Jo', theme: 'light', onboarded: true }, now: new Date('2026-12-15T10:00:00Z') })));
    expect(file.app).toBe(BACKUP_APP);
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(file.prefs.onboarded, 'intro-seen stays with the device').toBeUndefined();
    const b = read(file);
    expect(b.format).toBe(2);
    expect(b.progress.xp).toBe(420);
    expect(Object.keys(b.programs).sort()).toEqual(['motor', 'tank']);
    expect(b.programs.motor.routines[0].rungs[0].elems).toHaveLength(1);
    expect(b.dayOne).toEqual({ [tick]: true });
    expect(b.prefs).toMatchObject({ name: 'Jo', theme: 'light' });
    expect(b.exportedAt).toBe('2026-12-15T10:00:00.000Z');
  });

  it('progress stays at the top level, so older versions can still read a new file', () => {
    const file = makeBackup({ progress, programs: {}, dayOne: {}, prefs: DEFAULT_PREFS });
    expect(file.version).toBe(1);
    expect(file.xp).toBe(420);
  });

  it('reads a first-format (progress-only) file from an older version', () => {
    const old = { ...progress, exportedAt: '2026-11-01T00:00:00Z', app: 'controls-academy' };
    const b = read(old);
    expect(b.format).toBe(1);
    expect(b.progress.xp).toBe(420);
    expect(b.programs).toEqual({});
    expect(b.prefs).toBeNull();
  });

  it('an older file restores progress only, even if it carries other parts', () => {
    const b = read({ ...progress, programs: { motor: program }, dayOne: { [tick]: true }, prefs: { theme: 'light' } });
    expect(b.format).toBe(1);
    expect(b.programs).toEqual({});
    expect(b.dayOne).toEqual({});
    expect(b.prefs).toBeNull();
  });

  it('a file from a newer version is flagged, not half-read', () => {
    expect(readBackup({ ...progress, app: BACKUP_APP, format: 3 })).toBe('newer');
  });

  it('rejects files that are not Controls Academy backups', () => {
    expect(readBackup(null)).toBeNull();
    expect(readBackup([])).toBeNull();
    expect(readBackup({ app: 'something-else', ...progress })).toBeNull();
    expect(readBackup({ app: BACKUP_APP, format: 2 })).toBeNull();
  });

  it('skips a damaged part instead of the whole file', () => {
    const file = JSON.parse(JSON.stringify(makeBackup({ progress, programs: { motor: program }, dayOne: { [tick]: true }, prefs: DEFAULT_PREFS })));
    file.programs.tank = { tags: 'nope' };
    file.programs.constructor = program;
    file.programs.unknownMachine = program;
    file.dayOne.notAnItem = true;
    file.dayOne[DAY_ONE[0].items[1].id] = 'yes';
    file.prefs = { theme: 'purple', textScale: 99, name: 'x'.repeat(100) };
    const b = read(file);
    expect(Object.keys(b.programs)).toEqual(['motor']);
    expect(b.skipped, 'a program that is there but unreadable is noted, so restore leaves it alone').toEqual(['tank']);
    expect(b.dayOne).toEqual({ [tick]: true });
    expect(b.prefs!.theme).toBe(DEFAULT_PREFS.theme);
    expect(b.prefs!.textScale).toBe(DEFAULT_PREFS.textScale);
    expect(b.prefs!.name.length).toBe(30);
  });

  it('cleanDayOne keeps only known ids with boolean values', () => {
    expect(cleanDayOne('x')).toEqual({});
    expect(cleanDayOne([true])).toEqual({});
    expect(cleanDayOne({ [tick]: false, __proto__: true })).toEqual({ [tick]: false });
  });

  it('portable settings leave out whether the intro was seen', () => {
    expect('onboarded' in portable({ ...DEFAULT_PREFS, onboarded: true })).toBe(false);
  });

  it('summarize counts what people recognise', () => {
    expect(summarize(progress)).toEqual({ xp: 420, lessons: 1, hunts: 0, exams: 0 });
  });
});

describe('putting a backup on the device', () => {
  it('a full restore replaces programs exactly; an older file keeps the ones here', async () => {
    await save(programKey('motor'), program);
    await save(programKey('vfd'), program);
    await save('day-one', { [tick]: true });
    const here = await loadExtras();
    expect(Object.keys(here.programs).sort()).toEqual(['motor', 'vfd']);

    // Older (progress-only) file: nothing else changes.
    await writeExtras({ programs: {}, dayOne: {} });
    expect(Object.keys((await loadExtras()).programs).sort()).toEqual(['motor', 'vfd']);
    expect(await load('day-one')).toEqual({ [tick]: true });

    // Full file: the device matches it, so an undo can put back exactly what was there.
    await writeExtras({ programs: { tank: program }, dayOne: {} }, true);
    const after = await loadExtras();
    expect(Object.keys(after.programs)).toEqual(['tank']);
    expect(after.dayOne).toEqual({});

    // A program the file holds but couldn't read stays on the device.
    await save(programKey('vfd'), program);
    await writeExtras({ programs: {}, dayOne: {}, skipped: ['vfd'] }, true);
    expect(Object.keys((await loadExtras()).programs)).toEqual(['vfd']);

    await writeExtras(here, true);
    expect(Object.keys((await loadExtras()).programs).sort()).toEqual(['motor', 'vfd']);
    expect((await loadExtras()).dayOne).toEqual({ [tick]: true });
  });
});

describe('daysSince', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  it('counts whole days and handles missing or bad dates', () => {
    expect(daysSince(null, now)).toBeNull();
    expect(daysSince('garbage', now)).toBeNull();
    expect(daysSince('2026-12-15T01:00:00Z', now)).toBe(0);
    expect(daysSince('2026-12-13T12:00:00Z', now)).toBe(2);
    expect(daysSince('2027-01-01T00:00:00Z', now), 'a clock moved back never goes negative').toBe(0);
  });
});
