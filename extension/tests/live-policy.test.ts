import { describe, expect, it } from 'vitest';
import bundledJson from '../site-policy.json';
import { BundledPolicySchema } from '../core/policy/site-policy';
import { LIVE_POLICY_INTERVAL_MS, refreshLivePolicy, type LivePolicyDeps } from '../core/live-policy';
import { Store, memoryKV } from '../core/storage/store';

const bundled = BundledPolicySchema.parse(bundledJson);
const T = Date.UTC(2026, 10, 30, 12);
const policy = (version: number, rules: unknown[] = []) => ({ version, issuedAt: '2026-11-30T00:00:00Z', rules, recommended: [] });

function setup(over: Partial<LivePolicyDeps> = {}) {
  let now = T;
  let body: unknown = policy(1);
  const urls: string[] = [];
  const deps: LivePolicyDeps = {
    now: () => now,
    store: new Store(memoryKV()),
    bundled,
    origin: 'https://ext.competer.xyz',
    hasPermission: async () => true,
    fetchJson: async (u) => { urls.push(u); return structuredClone(body); },
    ...over,
  };
  return { deps, urls, set: (b: unknown) => (body = b), advance: (ms: number) => (now += ms) };
}

describe('refreshLivePolicy', () => {
  it('fetches from the panel, stores the list and counts loosening values', async () => {
    const s = setup();
    s.set(policy(3, [{ host: 'www.reddit.com', dailyCap: 2 }, { host: 'www.reddit.com', dailyCap: 999, maxGrade: 2 }]));
    expect(await refreshLivePolicy(s.deps)).toEqual({ status: 'updated', version: 3, ignored: 2 });
    expect(s.urls).toEqual(['https://ext.competer.xyz/api/public/site-policy']);
    const st = await s.deps.store.read();
    expect(st.live?.version).toBe(3);
    expect(st.liveFetchedAt).toBe(T);
    expect(st.liveIgnored).toBe(2);
  });
  it('waits 48 hours between fetches unless forced', async () => {
    const s = setup();
    await refreshLivePolicy(s.deps);
    expect(await refreshLivePolicy(s.deps)).toEqual({ status: 'skipped', reason: 'fresh' });
    s.advance(LIVE_POLICY_INTERVAL_MS - 1);
    expect((await refreshLivePolicy(s.deps)).status).toBe('skipped');
    s.advance(1);
    expect((await refreshLivePolicy(s.deps)).status).toBe('unchanged');
    expect((await refreshLivePolicy(s.deps, { force: true })).status).toBe('unchanged');
    expect(s.urls).toHaveLength(3);
  });
  it('fetches nothing without the browser permission for the panel', async () => {
    const s = setup({ hasPermission: async () => false });
    expect(await refreshLivePolicy(s.deps)).toEqual({ status: 'skipped', reason: 'no_permission' });
    expect(s.urls).toEqual([]);
  });
  it('keeps the last good copy on invalid data, errors and older versions', async () => {
    const s = setup();
    s.set(policy(5, [{ host: '*.example.org', blocked: true }]));
    await refreshLivePolicy(s.deps);
    s.set({ version: 6, rules: 'nope' });
    expect((await refreshLivePolicy(s.deps, { force: true })).status).toBe('invalid');
    s.set(policy(4));
    expect((await refreshLivePolicy(s.deps, { force: true })).status).toBe('older');
    s.deps.fetchJson = async () => { throw new Error('offline'); };
    expect((await refreshLivePolicy(s.deps, { force: true })).status).toBe('error');
    const st = await s.deps.store.read();
    expect(st.live?.version).toBe(5);
    expect(st.live?.rules[0]).toMatchObject({ host: '*.example.org', blocked: true });
  });
});
