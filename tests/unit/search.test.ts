import { describe, expect, it } from 'vitest';
import { buildIndex, score } from '../../src/features/CommandPalette';
import { FLOWCHARTS } from '../../src/content/flowcharts';
import { DEVICES } from '../../src/content/devices';
import { SHEETS } from '../../src/content/cheatsheets';
import { MACHINE_INFO } from '../../src/plant/catalog';
import routes from '../../src/routes.json';

const index = buildIndex();
const top = (q: string) => index.map((i) => ({ i, s: score(i, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.i.path);

describe('search', () => {
  it('finds every flowchart, field device, cheat sheet and machine', () => {
    const paths = new Set(index.map((i) => i.path));
    for (const f of FLOWCHARTS) expect(paths, f.id).toContain(`reference/flow/${f.id}`);
    for (const d of DEVICES) expect(paths, d.id).toContain(`reference/device/${d.id}`);
    for (const s of SHEETS) expect(paths, s.id).toContain(`reference/cheats?s=${s.id}`);
    for (const m of MACHINE_INFO) expect(paths, m.id).toContain(`sim?m=${m.id}`);
  });
  it('a symptom typed the way a tech types it lands on the flowchart first', () => {
    expect(top('motor wont start')[0]).toBe('reference/flow/motor-wont-start');
    expect(top("motor won't start")[0]).toBe('reference/flow/motor-wont-start');
  });
  it('calculator words find the sheets that have one, and both dash styles match', () => {
    expect(top('calculator')).toEqual(expect.arrayContaining(['reference/cheats?s=analog', 'reference/cheats?s=ohms']));
    expect(top('4-20 scaling')).toContain('reference/cheats?s=analog');
    expect(top('4–20 scaling')).toContain('reference/cheats?s=analog');
  });
  it('every result goes to a route the app has', () => {
    const known = new Set(Object.keys(routes));
    for (const i of index) expect(known, i.path).toContain(i.path.split(/[/?]/)[0]);
  });
  it('no two results share a path and title', () => {
    const keys = index.map((i) => i.path + '|' + i.title);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
