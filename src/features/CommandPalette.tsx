import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { Button, Chip } from '../components/ui';
import { LESSONS } from '../content';
import { BRAND_GUIDES } from '../content/brands';
import { HARDWARE } from '../content/hardware';
import { GLOSSARY } from '../content/glossary';
import { FLOWCHARTS } from '../content/flowcharts';
import { DEVICES } from '../content/devices';
import { SHEETS } from '../content/cheatsheets';
import { MACHINE_INFO } from '../plant/catalog';
import { OP_LIST } from '../engine/ops';
import { href, navigate } from '../lib/router';

export interface Item {
  title: string;
  sub: string;
  path: string;
  icon: IconName;
  hay: string;
}

/** Everything search can find. Exported for tests/unit/search.test.ts. */
export function buildIndex(): Item[] {
  return [
    ...LESSONS.map((l) => ({ title: l.title, sub: `Lesson · ${l.summary}`, path: `lesson/${l.id}`, icon: 'learn' as const, hay: `${l.title} ${l.summary}` })),
    ...GLOSSARY.map((g) => ({ title: g.term, sub: `Glossary · ${g.def}`, path: `reference/glossary?t=${g.id}`, icon: 'book' as const, hay: `${g.term} ${(g.aka ?? []).join(' ')} ${g.def}` })),
    ...OP_LIST.map((o) => ({ title: `${o.op} — ${o.title}`, sub: `Instruction · ${o.summary}`, path: `reference/instructions?op=${o.op}`, icon: 'sim' as const, hay: `${o.op} ${o.title} ${o.summary}` })),
    ...BRAND_GUIDES.map((b) => ({ title: b.name, sub: 'Brand field guide', path: `reference/brand/${b.id}`, icon: 'layers' as const, hay: `${b.name} ${b.software.map((s) => s.name).join(' ')} ${b.hardware.join(' ')} ${b.us ?? ''} ${b.tips.join(' ')} ${b.gotchas.join(' ')}` })),
    { title: 'PLC hardware library (3D)', sub: 'Reference', path: 'reference/hardware', icon: 'layers' as const, hay: 'hardware 3d models plc rack chassis brick remote io library' },
    ...HARDWARE.map((m) => ({ title: m.name, sub: '3D hardware model', path: `reference/hw/${m.id}`, icon: 'layers' as const, hay: `${m.name} ${m.role} ${m.software} ${m.brand}` })),
    // Field help: a tech typing a symptom ("motor won't start", "4-20") should land on the chart or sheet.
    ...FLOWCHARTS.map((f) => ({ title: f.title, sub: `Troubleshooting flowchart · ${f.symptom}`, path: `reference/flow/${f.id}`, icon: 'wrench' as const, hay: `${f.title} ${f.symptom} flowchart troubleshoot ${f.steps.map((st) => st.ask ?? '').join(' ')}` })),
    ...DEVICES.map((d) => ({ title: d.name, sub: `Field device · ${d.what}`, path: `reference/device/${d.id}`, icon: 'meter' as const, hay: `${d.name} ${d.kind.replace(/-/g, ' ')} ${d.what} field device wiring test` })),
    ...SHEETS.map((c) => ({ title: c.title, sub: `Cheat sheet${c.id in CALC_SHEETS ? ' with calculator' : ''} · ${c.intro}`, path: `reference/cheats?s=${c.id}`, icon: 'download' as const, hay: `${c.title} ${c.intro} cheat sheet ${CALC_SHEETS[c.id] ?? ''} ${(c.lines ?? []).join(' ')} ${(c.tables ?? []).map((t) => t.caption).join(' ')}` })),
    { title: 'Day one at a new plant', sub: 'Checklist · safety, people, prints, backups', path: 'reference/day-one', icon: 'check', hay: 'day one first day new plant job checklist start' },
    ...MACHINE_INFO.map((m) => ({ title: m.title, sub: `Simulator machine · ${m.summary}`, path: `sim?m=${m.id}`, icon: 'sim' as const, hay: `${m.title} ${m.summary} simulator machine` })),
    { title: 'Simulator', sub: 'PLC workbench with the motor station', path: 'sim', icon: 'sim', hay: 'simulator workbench ladder editor run step' },
    { title: 'Fault Hunt', sub: 'Troubleshooting practice', path: 'troubleshoot', icon: 'wrench', hay: 'fault hunt troubleshoot meter practice' },
    { title: 'Wiring trainer', sub: 'Wire a circuit and test it', path: 'wiring', icon: 'branch', hay: 'wiring trainer wire circuit three-wire loop terminals' },
    { title: 'Review', sub: 'Spaced review of what you missed', path: 'review', icon: 'learn', hay: 'review spaced repetition practice flashcards quiz' },
    { title: 'Practice exams', sub: 'Timed or untimed, by level', path: 'exam', icon: 'learn', hay: 'exam test practice readiness quiz certificate' },
    { title: 'Settings & backup', sub: 'Theme, sound, brand, backup and restore', path: 'profile', icon: 'gear', hay: 'settings profile theme dark light sound export import backup restore certificate badges' },
  ];
}

/** Extra words for sheets that have a live calculator, so "calculator" and "scaling" find them. */
const CALC_SHEETS: Record<string, string> = { analog: 'calculator scaling convert milliamps percent span', ohms: 'calculator volts amps ohms watts power' };

/** Shown when nothing matches: words that always find something, so a beginner can keep going. */
const SUGGEST = ['timer', 'sinking', 'seal-in', 'Siemens', 'overload'];

/** Lower case, no apostrophes ("wont" finds "won't"), and "4-20" / "4–20" alike, so typed words match the content. */
const norm = (s: string) => s.toLowerCase().replace(/['‘’]/g, '').replace(/[–—]/g, '-');

/** Score one item for a query; 0 means it doesn't match every word. Exported for tests. */
export function score(item: Item, q: string): number {
  const t = norm(item.title);
  const h = norm(item.hay);
  let s = 0;
  for (const w of norm(q).split(/\s+/).filter(Boolean)) {
    if (t.startsWith(w)) s += 6;
    else if (t.includes(w)) s += 4;
    else if (h.includes(w)) s += 1;
    else return 0;
  }
  return s;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const index = useMemo(buildIndex, []);
  const listRef = useRef<HTMLUListElement>(null);
  const results = useMemo(() => {
    const qq = q.trim().toLowerCase();
    if (!qq) return index.filter((i) => i.icon === 'learn').slice(0, 8);
    return index.map((i) => ({ i, s: score(i, qq) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 20).map((x) => x.i);
  }, [q, index]);
  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => { if (!open) setQ(''); }, [open]);
  const go = (it: Item) => { onClose(); navigate(it.path); };

  return (
    <Sheet open={open} onClose={onClose} title="Search" wide>
      <div className="relative">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
        <input
          className="input !pl-10"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Lessons, symptoms, devices, terms, brands…"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-label="Search"
          aria-controls="palette-results"
          aria-activedescendant={results[active] ? `pal-${active}` : undefined}
          data-autofocus
          autoComplete="off"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === 'Enter' && results[active]) go(results[active]);
          }}
        />
      </div>
      {!q.trim() && <p className="text-xs text-muted m-0 mt-3" id="palette-hint">Start with a lesson, or type a symptom (motor won't start), a device, a term, an instruction (TON, XIC) or a brand.</p>}
      <ul id="palette-results" ref={listRef} role="listbox" className="list-none p-0 m-0 mt-3 space-y-1 max-h-[55dvh] overflow-y-auto">
        {results.map((r, i) => (
          <li key={r.path + r.title} id={`pal-${i}`} role="option" aria-selected={i === active}>
            <button type="button" className="w-full flex gap-3 items-start text-left rounded-xl p-2.5 cursor-pointer min-h-12" style={{ background: i === active ? 'var(--blue-soft)' : undefined }} onClick={() => go(r)} onMouseEnter={() => setActive(i)}>
              <Icon name={r.icon} size={18} className="flex-none mt-0.5 text-glow" />
              <span className="min-w-0">
                <span className="block font-semibold text-heading text-sm">{r.title}</span>
                <span className="block text-xs text-muted truncate">{r.sub}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {results.length === 0 && (
        <div className="state-box !py-4" role="status">
          <p className="state-title !text-base m-0">No matches for “{q.trim()}”</p>
          <p className="state-body text-sm m-0">Check the spelling, or search one word at a time. Try one of these:</p>
          <div className="flex flex-wrap justify-center gap-1.5 mt-2">
            {SUGGEST.map((w) => <Chip key={w} icon="search" onClick={() => setQ(w)}>{w}</Chip>)}
          </div>
          <div className="state-actions"><Button size="sm" href={href('reference/glossary')} onClick={onClose} iconEnd="chevron">Browse the glossary</Button></div>
        </div>
      )}
    </Sheet>
  );
}
