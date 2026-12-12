import { describe, expect, it, vi } from 'vitest';
import bundledJson from '../site-policy.json';
import { decideConsent, route, type RouterDeps } from '../core/router';
import { Store, memoryKV } from '../core/storage/store';
import { BundledPolicySchema } from '../core/policy/site-policy';
import { PROD_REGISTRY } from '../core/app/registry';
import { CHANNEL, MAX_FILLS } from '../core/protocol';

const ORIGIN = 'https://ext.competer.xyz';
const APP_TAB = 7;
const TARGET_TAB = 42;

function setup(over: Partial<RouterDeps> = {}) {
  let t = Date.UTC(2026, 10, 29, 12);
  const opened: string[] = [];
  const pushed: unknown[] = [];
  const granted = new Set<string>();
  const executed: string[] = [];
  const deps: RouterDeps = {
    now: () => t,
    store: new Store(memoryKV()),
    registry: PROD_REGISTRY,
    bundled: BundledPolicySchema.parse(bundledJson),
    version: '0.1.0',
    openConsent: async (id) => void opened.push(id),
    hasPermission: async (o) => granted.has(o),
    tabUrl: async (id) => (id === TARGET_TAB ? 'https://www.reddit.com/r/SaaS/comments/abc' : null),
    pushToTab: async (_tab, event, data) => void pushed.push({ event, data }),
    hasDataConsent: async () => true,
    execute: vi.fn(async (cap) => { executed.push(cap); return { ok: true, result: { done: cap } }; }),
    ...over,
  };
  let n = 0;
  const msg = (kind: string, payload: unknown = {}, extra: Record<string, unknown> = {}) => ({
    channel: CHANNEL, v: 1, msgId: `m${++n}`, ts: t, dir: 'p2e', kind, appId: 'competer-ext', nonce: `n${n}`, payload, ...extra,
  });
  const fromApp = { origin: ORIGIN, tabId: APP_TAB };
  return { deps, msg, fromApp, opened, pushed, granted, executed, advance: (ms: number) => (t += ms) };
}

async function connect(s: ReturnType<typeof setup>) {
  const r = await route(s.deps, s.msg('session.open', { capabilities: ['page.read', 'page.fill', 'page.navigate'] }), s.fromApp);
  expect(r.ok).toBe(true);
  const consentId = (r as { result: { consentId: string } }).result.consentId;
  const c = await decideConsent(s.deps, consentId, { approve: true });
  return c!.sessionId!;
}

describe('router: handshake', () => {
  it('hello works without a session and reveals no secrets', async () => {
    const s = setup();
    const r = await route(s.deps, s.msg('hello'), s.fromApp);
    expect(r).toMatchObject({ ok: true, result: { version: '0.1.0', enabled: true, session: null } });
  });
  it('an unknown origin gets nothing, even hello', async () => {
    const s = setup();
    expect(await route(s.deps, s.msg('hello'), { origin: 'https://evil.com', tabId: 1 })).toMatchObject({ ok: false, code: 'APP_ORIGIN_MISMATCH' });
  });
  it('session.open opens the consent window and the session exists only after approval', async () => {
    const s = setup();
    const r = await route(s.deps, s.msg('session.open', { capabilities: ['page.read', 'page.submit'] }), s.fromApp);
    expect(r).toMatchObject({ ok: true, result: { status: 'pending' } });
    expect(s.opened).toHaveLength(1);
    const st = await s.deps.store.read();
    expect(st.sessions).toHaveLength(0);
    // page.submit is not in the registry for this app, so it was never even asked for.
    expect(st.consents[0]!.capabilities).toEqual(['page.read']);
    const c = await decideConsent(s.deps, st.consents[0]!.consentId, { approve: true, capabilities: ['page.read', 'page.submit'] as never });
    expect(c?.status).toBe('approved');
    expect((await s.deps.store.read()).sessions[0]!.capabilities).toEqual(['page.read']);
    expect(s.pushed).toHaveLength(1);
  });
  it('a denied or expired consent creates nothing; a decided consent cannot be decided again', async () => {
    const s = setup();
    const r = await route(s.deps, s.msg('session.open', { capabilities: ['page.read'] }), s.fromApp);
    const id = (r as { result: { consentId: string } }).result.consentId;
    expect((await decideConsent(s.deps, id, { approve: false }))?.status).toBe('denied');
    expect(await decideConsent(s.deps, id, { approve: true })).toBeNull();
    const r2 = await route(s.deps, s.msg('session.open', { capabilities: ['page.read'] }), s.fromApp);
    s.advance(11 * 60 * 1000);
    expect(await decideConsent(s.deps, (r2 as { result: { consentId: string } }).result.consentId, { approve: true })).toBeNull();
    expect((await s.deps.store.read()).sessions).toHaveLength(0);
  });
  it('limits pending prompts per app', async () => {
    const s = setup();
    for (let i = 0; i < 3; i++) expect((await route(s.deps, s.msg('session.open', { capabilities: ['page.read'] }), s.fromApp)).ok).toBe(true);
    expect(await route(s.deps, s.msg('session.open', { capabilities: ['page.read'] }), s.fromApp)).toMatchObject({ ok: false, code: 'LIMIT_EXCEEDED' });
  });
  it('host.request needs a session, refuses hard-blocked hosts, and only adds the host after the browser granted it', async () => {
    const s = setup();
    expect(await route(s.deps, s.msg('host.request', { host: 'www.reddit.com' }), s.fromApp)).toMatchObject({ ok: false, code: 'SESSION_MISSING' });
    await connect(s);
    expect(await route(s.deps, s.msg('host.request', { host: 'accounts.google.com' }), s.fromApp)).toMatchObject({ ok: false, code: 'HOST_BLOCKED' });
    expect(await route(s.deps, s.msg('host.request', { host: 'https://www.reddit.com' }), s.fromApp)).toMatchObject({ ok: false, code: 'BAD_TARGET' });
    const r = await route(s.deps, s.msg('host.request', { host: 'www.reddit.com' }), s.fromApp);
    const id = (r as { result: { consentId: string } }).result.consentId;
    expect((await decideConsent(s.deps, id, { approve: true, granted: false }))?.status).toBe('denied');
    expect((await s.deps.store.read()).settings.allowedHosts).toEqual([]);
    const r2 = await route(s.deps, s.msg('host.request', { host: 'www.reddit.com' }), s.fromApp);
    await decideConsent(s.deps, (r2 as { result: { consentId: string } }).result.consentId, { approve: true, granted: true });
    expect((await s.deps.store.read()).settings.allowedHosts).toEqual(['www.reddit.com']);
  });
  it('host.request with several hosts opens one consent, drops hard-blocked ones, and adds all of them on one grant', async () => {
    const s = setup();
    await connect(s);
    const r = await route(s.deps, s.msg('host.request', { hosts: ['www.reddit.com', 'Forum.Example.org', 'accounts.google.com', 'www.reddit.com'] }), s.fromApp);
    expect(r).toMatchObject({ ok: true, result: { status: 'pending' } });
    expect(s.opened).toHaveLength(2); // the session's window and this one
    const st = await s.deps.store.read();
    const c = st.consents.at(-1)!;
    expect(c.hosts).toEqual(['www.reddit.com', 'forum.example.org']);
    await decideConsent(s.deps, c.consentId, { approve: true, granted: true });
    expect((await s.deps.store.read()).settings.allowedHosts).toEqual(['www.reddit.com', 'forum.example.org']);
    expect(await route(s.deps, s.msg('host.request', { hosts: ['accounts.google.com'] }), s.fromApp)).toMatchObject({ ok: false, code: 'HOST_BLOCKED' });
    expect(await route(s.deps, s.msg('host.request', { hosts: ['ok.example.org', 'evil.com/?q=reddit.com'] }), s.fromApp)).toMatchObject({ ok: false, code: 'BAD_TARGET' });
    const tooMany = Array.from({ length: 21 }, (_, i) => `s${i}.example.org`);
    expect(await route(s.deps, s.msg('host.request', { hosts: tooMany }), s.fromApp)).toMatchObject({ ok: false, code: 'BAD_TARGET' });
  });
  it('rules.set needs a session, replaces the user rules, and can only tighten', async () => {
    const s = setup();
    const rules = [{ host: 'www.reddit.com', dailyCap: 1, minSpacingSeconds: 3600 }];
    expect(await route(s.deps, s.msg('rules.set', { rules }), s.fromApp)).toMatchObject({ ok: false, code: 'SESSION_MISSING' });
    await connect(s);
    expect(await route(s.deps, s.msg('rules.set', { rules: [{ host: 'evil.com/x' }] }), s.fromApp)).toMatchObject({ ok: false, code: 'BAD_ENVELOPE' });
    const r = await route(s.deps, s.msg('rules.set', { rules }), s.fromApp);
    expect(r).toMatchObject({ ok: true, result: { count: 1 } });
    expect((await s.deps.store.read()).settings.rules).toEqual(rules);
    expect((await s.deps.store.read()).audit.at(-1)).toMatchObject({ kind: 'rules.set', outcome: 'done' });
    // A looser user value never applies: the merge is strictest-wins under the bundled ceiling.
    const { effectiveRule } = await import('../core/policy/site-policy');
    const loose = effectiveRule('www.reddit.com', s.deps.bundled, null, [{ host: 'www.reddit.com', dailyCap: 10_000, minSpacingSeconds: 0 }]);
    const base = effectiveRule('www.reddit.com', s.deps.bundled, null, []);
    expect(loose.dailyCap).toBe(base.dailyCap);
    expect(loose.minSpacingSeconds).toBe(base.minSpacingSeconds);
    expect(await route(s.deps, s.msg('rules.set', { rules: [] }), s.fromApp)).toMatchObject({ ok: true, result: { count: 0 } });
    expect((await s.deps.store.read()).settings.rules).toEqual([]);
  });
  it('activity.get needs a session and returns only this app\'s entries, newest first', async () => {
    const s = setup();
    expect(await route(s.deps, s.msg('activity.get'), s.fromApp)).toMatchObject({ ok: false, code: 'SESSION_MISSING' });
    await connect(s);
    await s.deps.store.update((st) => ({ state: { ...st, audit: [...st.audit, { id: 'au_other', at: 1, appId: 'someone-else', origin: 'https://x.example', kind: 'page.fill', host: 'x.example', outcome: 'done' }] }, result: null }));
    await route(s.deps, s.msg('rules.set', { rules: [] }), s.fromApp);
    const r = await route(s.deps, s.msg('activity.get'), s.fromApp);
    expect(r.ok).toBe(true);
    const entries = (r as { result: { entries: Array<{ appId: string; kind: string }> } }).result.entries;
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.every((e) => e.appId === 'competer-ext')).toBe(true);
    expect(entries[0]!.kind).toBe('rules.set');
  });
});

describe('router: actions', () => {
  async function ready() {
    const s = setup();
    const sessionId = await connect(s);
    const r = await route(s.deps, s.msg('host.request', { host: 'www.reddit.com' }), s.fromApp);
    await decideConsent(s.deps, (r as { result: { consentId: string } }).result.consentId, { approve: true, granted: true });
    s.granted.add('https://www.reddit.com/*');
    return { s, sessionId };
  }
  it('runs an allowed fill, counts it and logs it', async () => {
    const { s, sessionId } = await ready();
    const r = await route(s.deps, s.msg('page.fill', { tabId: TARGET_TAB, fieldKey: 'fk_1', text: 'Hello r/SaaS' }, { sessionId }), s.fromApp);
    expect(r).toMatchObject({ ok: true, result: { done: 'page.fill' } });
    expect(r.ok && r.auditId).toBeTruthy();
    const st = await s.deps.store.read();
    expect(Object.values(st.limits.counts)).toEqual([1]);
    expect(st.audit.at(-1)).toMatchObject({ kind: 'page.fill', host: 'www.reddit.com', outcome: 'done' });
  });
  it('a title and its body fill as one action, counted once', async () => {
    const { s, sessionId } = await ready();
    const r = await route(s.deps, s.msg('page.fill', { tabId: TARGET_TAB, fills: [{ fieldKey: 'fk_t', text: 'Title' }, { fieldKey: 'fk_b', text: 'Body' }] }, { sessionId }), s.fromApp);
    expect(r.ok).toBe(true);
    expect(s.executed).toEqual(['page.fill']);
    expect(Object.values((await s.deps.store.read()).limits.counts)).toEqual([1]);
    const boxes = (n: number) => Array.from({ length: n }, (_, i) => ({ fieldKey: `fk_${i}`, text: 'x' }));
    expect(await route(s.deps, s.msg('page.fill', { tabId: TARGET_TAB, fills: boxes(MAX_FILLS + 1) }, { sessionId }), s.fromApp)).toMatchObject({ ok: false, code: 'BAD_ENVELOPE' });
  });
  it(`up to ${MAX_FILLS} boxes of one item fill as one action`, async () => {
    const { s, sessionId } = await ready();
    const all = Array.from({ length: MAX_FILLS }, (_, i) => ({ fieldKey: `fk_${i}`, text: 'x' }));
    expect((await route(s.deps, s.msg('page.fill', { tabId: TARGET_TAB, fills: all }, { sessionId }), s.fromApp)).ok).toBe(true);
    expect(Object.values((await s.deps.store.read()).limits.counts)).toEqual([1]);
  });
  it('spacing stops a second fill right away, and the refusal is logged without executing', async () => {
    const { s, sessionId } = await ready();
    await route(s.deps, s.msg('page.fill', { tabId: TARGET_TAB, fieldKey: 'fk_1', text: 'Hello r/SaaS' }, { sessionId }), s.fromApp);
    const r = await route(s.deps, s.msg('page.fill', { tabId: TARGET_TAB, fieldKey: 'fk_1', text: 'Hello r/SaaS' }, { sessionId }), s.fromApp);
    expect(r).toMatchObject({ ok: false, code: 'COOLDOWN' });
    expect(s.executed).toEqual(['page.fill']);
    expect((await s.deps.store.read()).audit.at(-1)).toMatchObject({ outcome: 'denied', code: 'COOLDOWN' });
  });
  it('the session belongs to the tab that opened it', async () => {
    const { s, sessionId } = await ready();
    expect(await route(s.deps, s.msg('page.read', { tabId: TARGET_TAB }, { sessionId }), { origin: ORIGIN, tabId: 99 })).toMatchObject({ ok: false, code: 'SESSION_WRONG_TAB' });
  });
  it('a revoked browser permission denies even though settings still list the host', async () => {
    const { s, sessionId } = await ready();
    s.granted.clear();
    expect(await route(s.deps, s.msg('page.read', { tabId: TARGET_TAB }, { sessionId }), s.fromApp)).toMatchObject({ ok: false, code: 'BROWSER_PERMISSION_MISSING' });
  });
  it('page.navigate only opens allowed hosts', async () => {
    const { s, sessionId } = await ready();
    expect((await route(s.deps, s.msg('page.navigate', { url: 'https://www.reddit.com/r/SaaS/submit' }, { sessionId }), s.fromApp)).ok).toBe(true);
    expect(await route(s.deps, s.msg('page.navigate', { url: 'https://evil.com/?r=www.reddit.com' }, { sessionId }), s.fromApp)).toMatchObject({ ok: false, code: 'HOST_DENIED' });
  });
  it('rejects malformed payloads before anything runs', async () => {
    const { s, sessionId } = await ready();
    for (const p of [{ tabId: TARGET_TAB }, { tabId: TARGET_TAB, fieldKey: 'k', text: '' }, { tabId: TARGET_TAB, fieldKey: 'k', text: 'x'.repeat(40_001) }, { tabId: -1, fieldKey: 'k', text: 'x' }]) {
      expect(await route(s.deps, s.msg('page.fill', p, { sessionId }), s.fromApp)).toMatchObject({ ok: false, code: 'BAD_ENVELOPE' });
    }
    expect(s.executed).toEqual([]);
  });
  it('a read needs the data permission; data.request opens the consent window', async () => {
    let consent = false;
    const { s, sessionId } = await ready();
    s.deps.hasDataConsent = async () => consent;
    expect(await route(s.deps, s.msg('page.read', { tabId: TARGET_TAB }, { sessionId }), s.fromApp)).toMatchObject({ ok: false, code: 'CONSENT_DENIED', detail: 'data_websiteContent' });
    expect(s.executed).toEqual([]);
    const r = await route(s.deps, s.msg('data.request'), s.fromApp);
    expect(r).toMatchObject({ ok: true, result: { status: 'pending' } });
    const id = (r as { result: { consentId: string } }).result.consentId;
    expect((await decideConsent(s.deps, id, { approve: true, granted: true }))?.status).toBe('approved');
    consent = true;
    expect(await route(s.deps, s.msg('data.request'), s.fromApp)).toMatchObject({ ok: true, result: { status: 'approved' } });
    expect((await route(s.deps, s.msg('page.read', { tabId: TARGET_TAB }, { sessionId }), s.fromApp)).ok).toBe(true);
  });
  it('the kill switch stops everything', async () => {
    const { s, sessionId } = await ready();
    await s.deps.store.update((st) => ({ state: { ...st, settings: { ...st.settings, enabled: false } }, result: null }));
    expect(await route(s.deps, s.msg('page.read', { tabId: TARGET_TAB }, { sessionId }), s.fromApp)).toMatchObject({ ok: false, code: 'KILL_SWITCH' });
  });
});
