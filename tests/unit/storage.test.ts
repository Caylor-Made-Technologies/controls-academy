import { describe, expect, it } from 'vitest';
import { requestPersist, storageStatus } from '../../src/lib/storage';
import { shouldNudge } from '../../src/features/learn/BackupNudge';

describe('persistent storage', () => {
  it('reports protected, at risk, or unknown when the browser has no API or it throws', async () => {
    expect(await storageStatus(undefined)).toBe('unknown');
    expect(await storageStatus({ persisted: async () => true })).toBe('protected');
    expect(await storageStatus({ persisted: async () => false })).toBe('at-risk');
    expect(await storageStatus({ persisted: async () => { throw new Error('blocked'); } })).toBe('unknown');
    expect(await requestPersist({ persist: async () => true })).toBe('protected');
    expect(await requestPersist({ persist: async () => false })).toBe('at-risk');
    expect(await requestPersist({})).toBe('unknown');
  });
});

describe('backup reminder on Learn', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  it('waits for real progress', () => expect(shouldNudge(2, null, null, now)).toBe(false));
  it('shows with no backup yet, or one older than 30 days', () => {
    expect(shouldNudge(3, null, null, now)).toBe(true);
    expect(shouldNudge(5, '2026-11-01T00:00:00Z', null, now)).toBe(true);
    expect(shouldNudge(5, '2026-12-01T00:00:00Z', null, now)).toBe(false);
  });
  it('"Not now" hides it for 14 days', () => {
    expect(shouldNudge(5, null, '2026-12-10T00:00:00Z', now)).toBe(false);
    expect(shouldNudge(5, null, '2026-11-25T00:00:00Z', now)).toBe(true);
  });
});
