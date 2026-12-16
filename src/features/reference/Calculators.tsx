import { useId, useState } from 'react';
import { Button, Segmented } from '../../components/ui';
import { fmt, fmtSI, LOOP_TEXT, loopState, mAToPct, mAToValue, mAToVolts250, NO_VALUE, parseNum, readAs, solveOhms, valueToMA, type OhmKey } from '../../lib/calc';

/**
 * One labeled number box. A text input, so "12,5" works. `signed` fields get the full keyboard, because the
 * iPhone decimal pad has no minus key (a range can start at −40 °F).
 */
function NumField({ label, unit, value, onChange, hint, signed }: { label: string; unit?: string; value: string; onChange: (v: string) => void; hint?: string; signed?: boolean }) {
  const id = useId();
  const bad = value.trim() !== '' && parseNum(value) === null;
  const note = bad ? 'Not a number: digits only, no units.' : readAs(value) !== null ? `Read as ${readAs(value)}` : null;
  const help = [note, hint].filter(Boolean).join(' · ');
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-semibold text-heading mb-1">{label}{unit && <span className="text-muted font-normal"> ({unit})</span>}</label>
      <input id={id} className="input" inputMode={signed ? 'text' : 'decimal'} autoComplete="off" autoCorrect="off" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad || undefined} aria-describedby={help ? `${id}-h` : undefined} />
      {help && <p id={`${id}-h`} className={`m-0 mt-1 text-xs ${bad ? 'text-alarm' : 'text-muted'}`}>{help}</p>}
    </div>
  );
}

type Dir = 'mA' | 'value';

/** 4–20 mA ↔ process value, with percent, volts on a 250 Ω input and what the current means. */
export function LoopCalc() {
  const unitId = useId();
  const [low, setLow] = useState('0');
  const [high, setHigh] = useState('100');
  const [unit, setUnit] = useState('');
  const [dir, setDir] = useState<Dir>('mA');
  const [input, setInput] = useState('12');
  const lo = parseNum(low);
  const hi = parseNum(high);
  const x = parseNum(input);
  const u = unit.trim().slice(0, 12);
  const span = lo !== null && hi !== null && lo !== hi ? { low: lo, high: hi } : null;
  let lines: string[] = [];
  let state = '';
  let error = '';
  if (lo === null || hi === null || x === null) error = 'Enter the range and a reading.';
  else if (!span) error = 'The low and high ends of the range must be different.';
  else if (dir === 'mA') {
    const st = loopState(x);
    lines = [
      NO_VALUE.has(st) ? 'No valid process value (fault or no signal).' : `Process value: ${fmt(mAToValue(x, span)!)}${u ? ` ${u}` : ''}`,
      ...(NO_VALUE.has(st) ? [] : [`Percent of span: ${fmt(mAToPct(x), 3)} %`]),
      `On a 250 Ω input: ${fmt(mAToVolts250(x), 3)} V`,
    ];
    state = LOOP_TEXT[st];
  } else {
    const mA = valueToMA(x, span)!;
    if (mA < 4 - 1e-9 || mA > 20 + 1e-9) {
      lines = [`Percent of span: ${fmt(mAToPct(mA), 3)} %`];
      state = 'Outside the range: a transmitter would hold near 3.8 or 20.5 mA here, or send its fault current, depending on how it is set up.';
    } else {
      lines = [`Expected current: ${fmt(mA)} mA`, `Percent of span: ${fmt(mAToPct(mA), 3)} %`, `On a 250 Ω input: ${fmt(mAToVolts250(mA), 3)} V`];
      state = LOOP_TEXT[loopState(mA)];
    }
  }
  /** Switching sides carries the reading over, so "12" doesn't quietly change meaning. */
  const switchDir = (d: Dir) => {
    if (d === dir) return;
    if (span && x !== null) {
      const other = d === 'value' ? (NO_VALUE.has(loopState(x)) ? null : mAToValue(x, span)) : valueToMA(x, span);
      setInput(other === null ? '' : fmt(other));
    } else setInput('');
    setDir(d);
  };
  return (
    <section className="no-print calc mt-3 pt-3" aria-label="4–20 mA calculator">
      <h3 className="text-base font-bold m-0 mb-2">Calculator</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <NumField label="Range low" value={low} onChange={setLow} hint="Value at 4 mA" signed />
        <NumField label="Range high" value={high} onChange={setHigh} hint="Value at 20 mA" signed />
        <div className="min-w-0 col-span-2 sm:col-span-1">
          <label className="block text-xs font-semibold text-heading mb-1" htmlFor={unitId}>Units <span className="text-muted font-normal">(optional)</span></label>
          <input id={unitId} className="input" value={unit} maxLength={12} onChange={(e) => setUnit(e.target.value)} placeholder="psi, ft, °F…" autoComplete="off" />
        </div>
      </div>
      <Segmented<Dir> label="What you have" className="mt-3" value={dir} onChange={switchDir} options={[{ value: 'mA', label: 'I have the mA' }, { value: 'value', label: 'I have the value' }]} />
      <div className="mt-2 max-w-xs">
        <NumField label={dir === 'mA' ? 'Loop current' : 'Process value'} unit={dir === 'mA' ? 'mA' : u || undefined} value={input} onChange={setInput} signed={dir === 'value'} />
      </div>
      <output className="block mt-3 text-sm" aria-atomic="true">
        {error ? <span className="text-muted">{error}</span> : (
          <>
            {lines.map((l) => <span key={l} className="block font-semibold text-heading tabular-nums">{l}</span>)}
            <span className="block mt-1">{state}</span>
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
        <output className="flex-1 min-w-0 text-sm" aria-atomic="true">
          {res.values
            ? OHM_FIELDS.map((f) => <span key={f.k} className="block font-semibold text-heading tabular-nums">{f.label}: {f.k === 'I' ? `${fmt(res.values!.I)} ` : fmtSI(res.values![f.k])}{f.unit}{f.k === 'I' && Math.abs(res.values!.I) < 1 && res.values!.I !== 0 ? ` (${fmt(res.values!.I * 1000)} mA)` : ''}</span>)
            : <span className="text-muted">{res.error}</span>}
        </output>
        <Button size="sm" icon="reset" onClick={() => setVals({ V: '', I: '', R: '', P: '' })}>Clear</Button>
      </div>
    </section>
  );
}
