import { describe, expect, it } from 'vitest';
import { debouncedSaver, load, remove } from '../../src/state/persist';

describe('debounced saver', () => {
  it('flush writes the waiting value at once', async () => {
    const s = debouncedSaver<number>('saver-test', 10_000);
    s(1);
    s(2);
    await s.flush();
    expect(await load('saver-test')).toBe(2);
    await remove('saver-test');
  });

  it('cancel drops a waiting value, so an erase is not undone by a late save', async () => {
    const s = debouncedSaver<number>('saver-test-2', 20);
    s(5);
    s.cancel();
    await new Promise((r) => setTimeout(r, 60));
    expect(await load('saver-test-2')).toBeUndefined();
    await s.flush();
    expect(await load('saver-test-2'), 'nothing left to flush after a cancel').toBeUndefined();
  });
});
