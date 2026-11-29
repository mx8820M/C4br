import { describe, expect, it } from 'vitest';
import { DAY_MS, READS_PER_HOUR, checkLimit, commitSuccess, emptyLimitState, pruneLimitState, stampAttempt } from '../core/policy/limits';
import { Mutex } from '../core/storage/mutex';

const L = { maxGrade: 1 as const, dailyCap: 2, minSpacingSeconds: 60 };
const T = Date.UTC(2026, 10, 29, 12);

describe('limits', () => {
  it('enforces spacing from the last attempt, even a failed one', () => {
    let s = stampAttempt(emptyLimitState(), 'fill', 'h.com', T);
    expect(checkLimit(s, 'fill', 'h.com', L, T + 30_000)).toMatchObject({ ok: false, code: 'COOLDOWN', retryInMs: 30_000 });
    expect(checkLimit(s, 'fill', 'h.com', L, T + 60_000).ok).toBe(true);
    s = stampAttempt(s, 'fill', 'other.com', T);
    expect(checkLimit(s, 'fill', 'h.com', L, T + 60_000).ok).toBe(true);
  });
  it('counts only successes, per day, and a new day starts fresh', () => {
    let s = emptyLimitState();
    s = commitSuccess(commitSuccess(s, 'fill', 'h.com', T), 'fill', 'h.com', T);
    expect(checkLimit(s, 'fill', 'h.com', L, T + 3600_000)).toMatchObject({ ok: false, code: 'LIMIT_EXCEEDED', used: 2 });
    expect(checkLimit(s, 'fill', 'h.com', L, T + DAY_MS).ok).toBe(true);
  });
  it('a cap of 0 refuses every fill but never reads', () => {
    const z = { ...L, dailyCap: 0 };
    expect(checkLimit(emptyLimitState(), 'fill', 'h.com', z, T).ok).toBe(false);
    expect(checkLimit(emptyLimitState(), 'read', 'h.com', z, T).ok).toBe(true);
  });
  it('caps reads per hour per host', () => {
    let s = emptyLimitState();
    for (let i = 0; i < READS_PER_HOUR; i++) s = commitSuccess(s, 'read', 'h.com', T);
    expect(checkLimit(s, 'read', 'h.com', L, T)).toMatchObject({ ok: false, code: 'LIMIT_EXCEEDED' });
    expect(checkLimit(s, 'read', 'other.com', L, T).ok).toBe(true);
    expect(checkLimit(s, 'read', 'h.com', L, T + 3_600_000).ok).toBe(true);
  });
  it('prunes old windows', () => {
    const s = commitSuccess(emptyLimitState(), 'fill', 'h.com', T);
    expect(Object.keys(pruneLimitState(s, T + 10 * DAY_MS).counts)).toHaveLength(0);
    expect(Object.keys(pruneLimitState(s, T + DAY_MS).counts)).toHaveLength(1);
  });
});

describe('Mutex', () => {
  it('serialises read-modify-write so no increment is lost', async () => {
    const m = new Mutex();
    let n = 0;
    await Promise.all(Array.from({ length: 50 }, () => m.run(async () => { const v = n; await new Promise((r) => setTimeout(r, 0)); n = v + 1; })));
    expect(n).toBe(50);
  });
  it('a failing task does not block the queue', async () => {
    const m = new Mutex();
    await expect(m.run(() => { throw new Error('x'); })).rejects.toThrow('x');
    await expect(m.run(() => 42)).resolves.toBe(42);
  });
});
