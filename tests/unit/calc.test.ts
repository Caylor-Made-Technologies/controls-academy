import { describe, expect, it } from 'vitest';
import { fmt, fmtSI, loopState, mAToPct, mAToValue, mAToVolts250, NO_VALUE, parseNum, readAs, solveOhms, valueToMA } from '../../src/lib/calc';

describe('parseNum', () => {
  it('reads plain, decimal-comma, thousands and negative numbers', () => {
    expect(parseNum('12')).toBe(12);
    expect(parseNum(' 12.5 ')).toBe(12.5);
    expect(parseNum('12,5')).toBe(12.5);
    expect(parseNum('1,200')).toBe(1200);
    expect(parseNum('1,200.5')).toBe(1200.5);
    expect(parseNum('-3')).toBe(-3);
    expect(parseNum('.5')).toBe(0.5);
    expect(parseNum('4.7e3')).toBe(4700);
  });
  it('a leading zero is a decimal comma, never thousands (0,250 A is a quarter amp)', () => {
    expect(parseNum('0,250')).toBe(0.25);
    expect(parseNum('00,500')).toBe(0.5);
    expect(parseNum('3,600')).toBe(3600);
    expect(readAs('3,600'), 'an ambiguous entry says how it was read').toBe('3600');
    expect(readAs('12')).toBeNull();
    expect(readAs('-3')).toBeNull();
  });
  it('takes a typographic minus, a plus sign, thousands spaces and k/M suffixes', () => {
    expect(parseNum('\u221240')).toBe(-40);
    expect(parseNum('+5')).toBe(5);
    expect(parseNum('1 200')).toBe(1200);
    expect(parseNum('4.7k')).toBe(4700);
    expect(parseNum('1.5 M')).toBe(1.5e6);
    expect(readAs('4.7k')).toBe('4700');
  });
  it('rejects empty, non-numbers, stray spaces and units', () => {
    for (const s of ['', '  ', 'abc', '12a', '1..2', '--1', 'Infinity', 'NaN', '1e999', '1 5', '12 mA', 'k']) expect(parseNum(s), s).toBeNull();
  });
});

describe('fmt', () => {
  it('rounds to significant figures without trailing zeros', () => {
    expect(fmt(9.333333)).toBe('9.333');
    expect(fmt(2.5)).toBe('2.5');
    expect(fmt(-0)).toBe('0');
    expect(fmt(1e-15)).toBe('0');
    expect(fmt(Number.NaN)).toBe('—');
    expect(fmt(12345678)).toBe('1.235e+7');
    expect(fmt(0.00002)).toBe('2e-5');
  });
  it('fmtSI uses k and M for big values', () => {
    expect(fmtSI(1200)).toBe('1200 ');
    expect(fmtSI(47000)).toBe('47 k');
    expect(fmtSI(1e6)).toBe('1 M');
    expect(fmtSI(0.5)).toBe('0.5 ');
  });
});

describe('4–20 mA (matches the cheat sheet examples)', () => {
  it('0–5 m level, 12 mA → 2.5 m', () => expect(mAToValue(12, { low: 0, high: 5 })).toBeCloseTo(2.5));
  it('0–150 psi, 50 psi → 9.33 mA', () => expect(valueToMA(50, { low: 0, high: 150 })).toBeCloseTo(9.333, 3));
  it('quick points', () => {
    expect(mAToPct(4)).toBe(0);
    expect(mAToPct(8)).toBe(25);
    expect(mAToPct(12)).toBe(50);
    expect(mAToPct(20)).toBe(100);
  });
  it('250 Ω turns 4–20 mA into 1–5 V', () => {
    expect(mAToVolts250(4)).toBeCloseTo(1);
    expect(mAToVolts250(20)).toBeCloseTo(5);
  });
  it('reversed and offset ranges work, zero-width does not', () => {
    expect(mAToValue(4, { low: 100, high: 0 })).toBe(100);
    expect(mAToValue(20, { low: -40, high: 120 })).toBe(120);
    expect(valueToMA(mAToValue(13.7, { low: -40, high: 120 })!, { low: -40, high: 120 })).toBeCloseTo(13.7);
    expect(mAToValue(12, { low: 5, high: 5 })).toBeNull();
    expect(valueToMA(5, { low: 5, high: 5 })).toBeNull();
  });
  it('loop states follow the sheet ranges', () => {
    expect(loopState(0)).toBe('no-current');
    expect(loopState(3.6)).toBe('fault-low');
    expect(loopState(3.7)).toBe('under');
    expect(loopState(3.8)).toBe('ok');
    expect(loopState(12)).toBe('ok');
    expect(loopState(20.5)).toBe('ok');
    expect(loopState(20.8)).toBe('over');
    expect(loopState(21)).toBe('fault-high');
    expect(loopState(-4)).toBe('reversed');
  });
  it('fault, no-signal and reversed currents carry no process value', () => {
    for (const mA of [-4, 0, 2, 22]) expect(NO_VALUE.has(loopState(mA)), String(mA)).toBe(true);
    for (const mA of [3.7, 12, 20.8]) expect(NO_VALUE.has(loopState(mA)), String(mA)).toBe(false);
  });
});

describe("Ohm's law", () => {
  it('cheat sheet example: 24 V across 1,200 Ω → 20 mA', () => {
    const r = solveOhms({ V: 24, R: 1200 });
    expect(r.values!.I).toBeCloseTo(0.02);
    expect(r.values!.P).toBeCloseTo(0.48);
  });
  it('every pair gives the same four values', () => {
    const want = { V: 12, I: 2, R: 6, P: 24 };
    const pairs: [keyof typeof want, keyof typeof want][] = [['V', 'I'], ['V', 'R'], ['I', 'R'], ['V', 'P'], ['I', 'P'], ['R', 'P']];
    for (const [a, b] of pairs) {
      const r = solveOhms({ [a]: want[a], [b]: want[b] });
      for (const k of ['V', 'I', 'R', 'P'] as const) expect(r.values![k], `${a}+${b} → ${k}`).toBeCloseTo(want[k]);
    }
  });
  it('needs exactly two values', () => {
    expect(solveOhms({ V: 1 }).error).toMatch(/two/);
    expect(solveOhms({ V: 1, I: 1, R: 1 }).error).toMatch(/only two/);
  });
  it('explains impossible combinations instead of dividing by zero', () => {
    expect(solveOhms({ V: 24, R: 0 }).error).toMatch(/short/);
    expect(solveOhms({ V: 24, I: 0 }).error).toMatch(/open circuit/);
    expect(solveOhms({ V: 24, P: 0 }).error).toMatch(/open circuit/);
    expect(solveOhms({ V: 0, P: 5 }).values).toBeNull();
    expect(solveOhms({ R: -5, I: 1 }).values).toBeNull();
    expect(solveOhms({ V: 12, I: -2 }).values).toBeNull();
    expect(solveOhms({ R: 0, P: 3 }).values).toBeNull();
  });
  it('0 W at a real resistance is 0 V and 0 A', () => {
    const r = solveOhms({ R: 10, P: 0 });
    expect(r.values).toEqual({ V: 0, I: 0, R: 10, P: 0 });
  });
});
