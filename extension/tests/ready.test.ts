import { describe, expect, it } from 'vitest';
import { READY_PATH, badgeText, refreshReady, type ReadyDeps } from '../core/ready';
import { Store, memoryKV } from '../core/storage/store';
import { loadState } from '../core/storage/state';

const ID = '7c1f1f0e-1d2b-4c1a-9a51-0e7a3f0b2c11';
const ok = (count = 1) => ({ status: 200, body: { count, items: count ? [{ id: ID, title: 'Launch post', host: 'www.reddit.com' }] : [] } });

function setup(over: Partial<ReadyDeps> = {}) {
  let answer: { status: number; body: unknown } = ok();
  const badges: string[] = [];
  const urls: string[] = [];
  const deps: ReadyDeps = {
    now: () => 1000,
    store: new Store(memoryKV()),
    origin: 'https://ext.competer.xyz',
    hasPermission: async () => true,
    fetchJson: async (u) => { urls.push(u); return structuredClone(answer); },
    setBadge: async (t) => void badges.push(t),
    ...over,
  };
  return { deps, badges, urls, answer: (a: { status: number; body: unknown }) => (answer = a) };
}

describe('refreshReady', () => {
  it('stores the list from the panel and shows the count on the badge', async () => {
    const s = setup();
    expect(await refreshReady(s.deps)).toEqual({ status: 'ok', count: 1 });
    expect(s.urls).toEqual([`https://ext.competer.xyz${READY_PATH}`]);
    expect((await s.deps.store.read()).ready).toMatchObject({ count: 1, fetchedAt: 1000, items: [{ id: ID }] });
    expect(s.badges).toEqual(['1']);
  });
  it('asks nothing without the panel permission, and clears what it had', async () => {
    const s = setup();
    await refreshReady(s.deps);
    s.deps.hasPermission = async () => false;
    expect(await refreshReady(s.deps)).toEqual({ status: 'cleared', reason: 'no_permission' });
    expect(s.urls).toHaveLength(1);
    expect((await s.deps.store.read()).ready).toBeNull();
    expect(s.badges.at(-1)).toBe('');
  });
  it('signed out (401) clears the list and the badge', async () => {
    const s = setup();
    await refreshReady(s.deps);
    s.answer({ status: 401, body: { error: 'Unauthorized' } });
    expect(await refreshReady(s.deps)).toEqual({ status: 'cleared', reason: 'signed_out' });
    expect((await s.deps.store.read()).ready).toBeNull();
    expect(s.badges.at(-1)).toBe('');
  });
  it.each([
    ['extra fields', { count: 1, items: [], text: 'secret' }],
    ['an item with text', { count: 1, items: [{ id: ID, title: 't', host: 'h', text: 'x' }] }],
    ['a title too long', { count: 1, items: [{ id: ID, title: 'x'.repeat(81), host: 'h' }] }],
    ['too many items', { count: 21, items: Array.from({ length: 21 }, () => ({ id: ID, title: 't', host: 'h' })) }],
    ['a negative count', { count: -1, items: [] }],
    ['not an object', 'hello'],
  ])('rejects %s', async (_, body) => {
    const s = setup();
    s.answer({ status: 200, body });
    expect(await refreshReady(s.deps)).toEqual({ status: 'cleared', reason: 'invalid' });
    expect(s.badges).toEqual(['']);
  });
  it('a network error clears rather than showing a stale count', async () => {
    const s = setup();
    await refreshReady(s.deps);
    s.deps.fetchJson = async () => { throw new Error('offline'); };
    expect(await refreshReady(s.deps)).toEqual({ status: 'cleared', reason: 'error' });
    expect(s.badges.at(-1)).toBe('');
  });
});

describe('badgeText', () => {
  it('is empty at zero and caps at 99+', () => {
    expect([badgeText(0), badgeText(7), badgeText(99), badgeText(100)]).toEqual(['', '7', '99', '99+']);
  });
});

describe('stored state from 0.1.0', () => {
  it('loads without a ready field, and drops an invalid one', () => {
    expect(loadState({ schemaVersion: 1 }).ready).toBeNull();
    expect(loadState({ schemaVersion: 1, ready: { count: 'x' } }).ready).toBeNull();
    expect(loadState({ schemaVersion: 1, ready: { count: 0, items: [], fetchedAt: 5 } }).ready).toEqual({ count: 0, items: [], fetchedAt: 5 });
  });
});
