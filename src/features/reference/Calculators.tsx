import { useId, useState } from 'react';
import { Button } from '../../components/ui';
import { fmt, LOOP_TEXT, loopState, mAToPct, mAToValue, mAToVolts250, parseNum, solveOhms, valueToMA, type OhmKey } from '../../lib/calc';

/** One labeled number box. Text input with a decimal keyboard, so "12,5" and a minus sign both work on phones. */
function NumField({ label, unit, value, onChange, hint }: { label: string; unit?: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const id = useId();
  const bad = value.trim() !== '' && parseNum(value) === null;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-semibold text-heading mb-1">{label}{unit && <span className="text-muted font-normal"> ({unit})</span>}</label>
      <input id={id} className="input" inputMode="decimal" autoComplete="off" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad || hint ? `${id}-h` : undefined} />
      {(bad || hint) && <p id={`${id}-h`} className={`m-0 mt-1 text-xs ${bad ? 'text-alarm' : 'text-muted'}`}>{bad ? 'Not a number' : hint}</p>}
    </div>
  );
}

/** 4–20 mA ↔ process value, with percent, volts on a 250 Ω input and what the current means. */
export function LoopCalc() {
  const [low, setLow] = useState('0');
  const [high, setHigh] = useState('100');
  const [unit, setUnit] = useState('');
  const [dir, setDir] = useState<'mA' | 'value'>('mA');
  const [input, setInput] = useState('12');
  const lo = parseNum(low);
  const hi = parseNum(high);
  const x = parseNum(input);
  const u = unit.trim().slice(0, 12);
  let out: { lines: string[]; state?: string; error?: string } = { lines: [] };
  if (lo === null || hi === null || x === null) out = { lines: [], error: 'Enter the range and a reading.' };
  else if (lo === hi) out = { lines: [], error: 'The low and high ends of the range must be different.' };
  else {
    const mA = dir === 'mA' ? x : valueToMA(x, { low: lo, high: hi })!;
    const value = dir === 'mA' ? mAToValue(x, { low: lo, high: hi })! : x;
    out = {
      lines: [
        dir === 'mA' ? `Process value: ${fmt(value)}${u ? ` ${u}` : ''}` : `Expected current: ${fmt(mA)} mA`,
        `Percent of span: ${fmt(mAToPct(mA), 3)} %`,
        `On a 250 Ω input: ${fmt(mAToVolts250(mA), 3)} V`,
      ],
      state: LOOP_TEXT[loopState(mA)],
    };
  }
  return (
    <section className="no-print calc mt-3 pt-3" aria-label="4–20 mA calculator">
      <h3 className="text-base font-bold m-0 mb-2">Calculator</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <NumField label="Range low" value={low} onChange={setLow} hint="Value at 4 mA" />
        <NumField label="Range high" value={high} onChange={setHigh} hint="Value at 20 mA" />
        <div className="min-w-0 col-span-2 sm:col-span-1">
          <label className="block text-xs font-semibold text-heading mb-1" htmlFor="calc-unit">Units <span className="text-muted font-normal">(optional)</span></label>
          <input id="calc-unit" className="input" value={unit} maxLength={12} onChange={(e) => setUnit(e.target.value)} placeholder="psi, ft, °F…" autoComplete="off" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="What you have">
        <Button size="sm" aria-pressed={dir === 'mA'} onClick={() => setDir('mA')}>I have the mA</Button>
        <Button size="sm" aria-pressed={dir === 'value'} onClick={() => setDir('value')}>I have the value</Button>
      </div>
      <div className="mt-2 max-w-xs">
        <NumField label={dir === 'mA' ? 'Loop current' : 'Process value'} unit={dir === 'mA' ? 'mA' : u || undefined} value={input} onChange={setInput} />
      </div>
      <output className="block mt-3 text-sm" aria-live="polite">
        {out.error ? <span className="text-muted">{out.error}</span> : (
          <>
            {out.lines.map((l) => <span key={l} className="block font-semibold text-heading tabular-nums">{l}</span>)}
            <span className="block mt-1">{out.state}</span>
          </>
        )}
      </output>
    </section>
  );
}

const OHM_FIELDS: { k: OhmKey; label: string; unit: string }[] = [
  { k: 'V', label: 'Volts', unit: 'V' },
  { k: 'I', label: 'Amps', unit: 'A' },
  { k: 'R', label: 'Ohms', unit: 'Ω' },
  { k: 'P', label: 'Watts', unit: 'W' },
];

/** Any two of volts, amps, ohms and watts → all four (DC or resistive loads). */
export function OhmsCalc() {
  const [vals, setVals] = useState<Record<OhmKey, string>>({ V: '24', I: '', R: '1200', P: '' });
  const known: Partial<Record<OhmKey, number>> = {};
  for (const f of OHM_FIELDS) { const n = parseNum(vals[f.k]); if (n !== null) known[f.k] = n; }
  const res = solveOhms(known);
  return (
    <section className="no-print calc mt-3 pt-3" aria-label="Ohm's law calculator">
      <h3 className="text-base font-bold m-0 mb-1">Calculator</h3>
      <p className="text-xs text-muted m-0 mb-2">Fill in any two; the other two are worked out. For DC and resistive loads.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {OHM_FIELDS.map((f) => <NumField key={f.k} label={f.label} unit={f.unit} value={vals[f.k]} onChange={(v) => setVals((o) => ({ ...o, [f.k]: v }))} />)}
      </div>
      <div className="flex flex-wrap items-start gap-2 mt-3">
        <output className="flex-1 min-w-0 text-sm" aria-live="polite">
          {res.values
            ? OHM_FIELDS.map((f) => <span key={f.k} className="block font-semibold text-heading tabular-nums">{f.label}: {fmt(res.values![f.k])} {f.unit}{f.k === 'I' && Math.abs(res.values!.I) < 1 && res.values!.I !== 0 ? ` (${fmt(res.values!.I * 1000)} mA)` : ''}</span>)
            : <span className="text-muted">{res.error}</span>}
        </output>
        <Button size="sm" icon="reset" onClick={() => setVals({ V: '', I: '', R: '', P: '' })}>Clear</Button>
      </div>
    </section>
  );
}
