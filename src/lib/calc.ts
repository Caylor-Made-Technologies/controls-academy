/**
 * Field calculators for the cheat sheets: 4–20 mA scaling and Ohm's law. Pure functions, no React, so they are
 * proven in tests/unit/calc.test.ts. Formulas match the "4–20 mA math" and "Ohm's law and power" sheets
 * (src/content/cheatsheets.ts).
 */

/**
 * Parse what someone typed. Accepts "12", "12.5", "+5", "-3" (also with a typographic minus), "12,5" (decimal
 * comma), "1,200" or "1 200" (thousands), "1e-3" and a k or M suffix ("4.7k", "1.5M"). Anything else, units
 * included, is not a number. "0,250" is a decimal comma (a leading zero is never a thousands group).
 */
export function parseNum(s: string): number | null {
  let t = s.trim().replace(/[\u2212\u2013\u2014]/g, '-').replace(/^\+/, '');
  if (!t) return null;
  let mult = 1;
  const suffix = /^(.*\d)\s*([kM])$/.exec(t);
  if (suffix) { t = suffix[1]; mult = suffix[2] === 'k' ? 1e3 : 1e6; }
  // Spaces only as thousands separators ("1 200"); "1 5" is a typo, not 15.
  if (/\s/.test(t)) {
    if (!/^-?[1-9]\d{0,2}( \d{3})+([.,]\d+)?$/.test(t)) return null;
    t = t.replace(/ /g, '');
  }
  // "1,200" or "1,200.5" = thousands (first group never starts with 0); any other single comma is a decimal comma.
  if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else if (/^-?\d*,\d+$/.test(t)) t = t.replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  const n = Number(t) * mult;
  return Number.isFinite(n) ? n : null;
}

/**
 * When a typed number could be read two ways or was rewritten ("3,600", "4.7k", "1 200"), the number it was read
 * as, to show under the field. Null for plain input.
 */
export function readAs(s: string): string | null {
  const n = parseNum(s);
  if (n === null) return null;
  const t = s.trim();
  return /[,\skM\u2212\u2013\u2014+]/.test(t) || /e/i.test(t) ? String(n) : null;
}

/** Round for display: up to `digits` significant figures, no trailing zeros, no "-0". */
export function fmt(n: number, digits = 4): string {
  if (!Number.isFinite(n)) return '—';
  if (Object.is(n, -0) || Math.abs(n) < 1e-12) return '0';
  if (Math.abs(n) >= 1e6 || Math.abs(n) < 1e-4) return n.toExponential(digits - 1).replace(/\.?0+e/, 'e');
  return String(Number(n.toPrecision(digits)));
}

/** Round with a k or M prefix for big values (1200 Ω → "1.2 k"), so the unit follows: `${fmtSI(r)}Ω`. */
export function fmtSI(n: number, digits = 4): string {
  const a = Math.abs(n);
  if (a >= 1e6 && a < 1e12) return `${fmt(n / 1e6, digits)} M`;
  if (a >= 1e4 && a < 1e6) return `${fmt(n / 1e3, digits)} k`;
  return `${fmt(n, digits)} `;
}

export type LoopState = 'ok' | 'under' | 'over' | 'fault-low' | 'fault-high' | 'no-current' | 'reversed';

/**
 * Where a loop current sits, using the sheet's ranges: about 3.8–20.5 mA is the measuring range; at or below
 * about 3.6 mA or at or above about 21 mA many transmitters signal a fault; 0 mA means no loop current.
 */
export function loopState(mA: number): LoopState {
  if (mA < -0.05) return 'reversed';
  if (mA <= 0.05) return 'no-current';
  if (mA <= 3.6) return 'fault-low';
  if (mA >= 21) return 'fault-high';
  if (mA < 3.8) return 'under';
  if (mA > 20.5) return 'over';
  return 'ok';
}

export const LOOP_TEXT: Record<LoopState, string> = {
  ok: 'In the normal measuring range.',
  under: 'Just under range: the process is below the bottom of the span, or the transmitter is starting to drift.',
  over: 'Just over range: the process is above the top of the span.',
  'fault-low': 'At or below about 3.6 mA: many transmitters send this to signal a fault. Check the transmitter and its card setup.',
  'fault-high': 'At or above about 21 mA: many transmitters send this to signal a fault. Check the transmitter and its card setup.',
  'no-current': 'No loop current. Usually an open wire, no loop power, a blown fuse, a dead transmitter or the meter\'s own mA fuse.',
  reversed: 'A negative reading: the meter leads are probably reversed.',
};

/** Currents that carry no process value: a fault signal, no signal or a reversed meter. */
export const NO_VALUE: ReadonlySet<LoopState> = new Set<LoopState>(['fault-low', 'fault-high', 'no-current', 'reversed']);

export interface Span { low: number; high: number }

/** Process value for a loop current: low + (mA − 4) ÷ 16 × (high − low). Null if the span has no width. */
export function mAToValue(mA: number, s: Span): number | null {
  if (s.high === s.low) return null;
  return s.low + ((mA - 4) / 16) * (s.high - s.low);
}

/** Expected loop current for a process value: 4 + 16 × (value − low) ÷ (high − low). */
export function valueToMA(value: number, s: Span): number | null {
  if (s.high === s.low) return null;
  return 4 + (16 * (value - s.low)) / (s.high - s.low);
}

/** Percent of span for a loop current (4 mA = 0 %, 20 mA = 100 %). */
export const mAToPct = (mA: number): number => ((mA - 4) / 16) * 100;

/** Voltage across a 250 Ω input resistor (4–20 mA → 1–5 V). */
export const mAToVolts250 = (mA: number): number => (mA / 1000) * 250;

export type OhmKey = 'V' | 'I' | 'R' | 'P';
export type OhmValues = Partial<Record<OhmKey, number>>;
export interface OhmResult { values: Record<OhmKey, number> | null; error?: string }

/**
 * Ohm's law and DC/resistive power from any two of volts, amps, ohms and watts. Gives all four.
 * More or fewer than two known values, or a combination with no single answer, returns an error to show.
 */
export function solveOhms(known: OhmValues): OhmResult {
  const keys = (['V', 'I', 'R', 'P'] as OhmKey[]).filter((k) => known[k] !== undefined && Number.isFinite(known[k]!));
  if (keys.length < 2) return { values: null, error: 'Enter any two of the four.' };
  if (keys.length > 2) return { values: null, error: 'Enter only two; clear the others.' };
  const { V, I, R, P } = known as Record<OhmKey, number>;
  if ((R !== undefined && R < 0) || (P !== undefined && P < 0)) return { values: null, error: 'Ohms and watts can\'t be negative.' };
  const pair = keys.join('');
  let v: number, i: number, r: number;
  switch (pair) {
    case 'VI': v = V; i = I; if (i === 0) return { values: null, error: v === 0 ? 'With 0 V and 0 A, the resistance can\'t be worked out.' : '0 A with voltage present means an open circuit: no current flows, so the resistance is effectively infinite.' }; r = v / i; break;
    case 'VR': v = V; r = R; if (r === 0) return { values: null, error: '0 Ω across a voltage is a short circuit.' }; i = v / r; break;
    case 'IR': i = I; r = R; v = i * r; break;
    case 'VP': v = V; if (v === 0) return { values: null, error: 'With 0 V, the current can\'t be worked out.' }; i = P / v; if (i === 0) return { values: null, error: '0 W with voltage present means an open circuit: no current flows, so the resistance is effectively infinite.' }; r = v / i; break;
    case 'IP': i = I; if (i === 0) return { values: null, error: 'With 0 A, the voltage can\'t be worked out.' }; v = P / i; r = v / i; break;
    case 'RP': r = R; if (r === 0) return { values: null, error: 'With 0 Ω, the voltage can\'t be worked out.' }; i = Math.sqrt(P / r); v = i * r; break;
    default: return { values: null, error: 'Enter any two of the four.' };
  }
  if (r < 0) return { values: null, error: 'Volts and amps need the same sign for a resistance.' };
  return { values: { V: v, I: i, R: r, P: v * i } };
}
