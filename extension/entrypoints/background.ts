/**
 * The brain: holds every rule, checks every request, keeps the log. No website can reach it
 * except through a gateway, and every gateway message goes through `route`.
 */
import { browser } from 'wxt/browser';
import bundledJson from '../site-policy.json';
import { decideConsent, route, type ExecResult, type RouterDeps } from '../core/router';
import { Store } from '../core/storage/store';
import { BundledPolicySchema } from '../core/policy/site-policy';
import { DEV_REGISTRY, PROD_REGISTRY, originPermission } from '../core/app/registry';
import { CAPABILITIES, type Capability } from '../core/protocol';
import { matchHost, parseHost, toOriginPattern } from '../core/policy/hostname';
import { effectiveRule } from '../core/policy/site-policy';
import { allowHost, removeHost } from '../core/hosts';
import { GATEWAY_SCRIPT_ID, createGatewaySync } from '../core/gateway-sync';
import { LIVE_POLICY_ALARM, LIVE_POLICY_INTERVAL_MS, refreshLivePolicy, type LivePolicyDeps } from '../core/live-policy';
import { READY_ALARM, READY_INTERVAL_MINUTES, refreshReady, type ReadyDeps } from '../core/ready';

export default defineBackground(() => {
  const registry = import.meta.env.DEV ? DEV_REGISTRY : PROD_REGISTRY;
  const bundled = BundledPolicySchema.parse(bundledJson);
  const store = new Store({
    get: async (k) => (await browser.storage.local.get(k))[k],
    set: async (k, v) => browser.storage.local.set({ [k]: v }),
  });

  const deps: RouterDeps = {
    now: () => Date.now(),
    store,
    registry,
    bundled,
    version: browser.runtime.getManifest().version,
    async openConsent(consentId) {
      await browser.windows.create({
        url: `${browser.runtime.getURL('/consent.html')}?id=${encodeURIComponent(consentId)}`,
        type: 'popup',
        width: 460,
        height: 560,
      });
    },
    hasPermission: (origin) => browser.permissions.contains({ origins: [origin] }),
    async tabUrl(tabId) {
      try {
        return (await browser.tabs.get(tabId)).url ?? null;
      } catch {
        return null;
      }
    },
    async pushToTab(tabId, event, data) {
      await browser.tabs.sendMessage(tabId, { type: 'c4br.push', event, data });
    },
    async hasDataConsent() {
      // Firefox reports optional data-collection grants here; Chrome has no such concept.
      const all = (await browser.permissions.getAll()) as { data_collection?: string[] };
      return Array.isArray(all.data_collection) ? all.data_collection.includes('websiteContent') : import.meta.env.BROWSER !== 'firefox';
    },
    async execute(capability, payload, target) {
      if (capability === 'page.navigate') {
        const tab = await browser.tabs.create({ url: target.url, active: true });
        return { ok: true, result: { tabId: tab.id ?? null } };
      }
      if (target.tabId === null) return { ok: false, code: 'BAD_TARGET' };
      if (capability === 'page.submit') return { ok: false, code: 'NOT_AVAILABLE', detail: 'G2 arrives in R2' };
      if (capability === 'page.read') return runAgent(target.tabId, { op: 'read', ...payload });
      // Several boxes of one item: filled in order, reported together; the first failure stops.
      const fills = 'fills' in payload ? payload.fills : [payload as { fieldKey: string; text: string }];
      const results: unknown[] = [];
      for (const f of fills) {
        const r = await runAgent(target.tabId, { op: 'fill', fieldKey: f.fieldKey, text: f.text });
        if (!r.ok) return results.length ? { ...r, detail: `${r.detail ?? r.code} (after ${results.length} filled)` } : r;
        results.push(r.result);
      }
      return { ok: true, result: 'fills' in payload ? { fills: results } : results[0] };
    },
  };

  /**
   * Inject the agent into the target tab's top frame (only now, after every check passed),
   * then hand it one operation. Repeat injections are harmless: the agent guards itself.
   */
  async function runAgent(tabId: number, msg: Record<string, unknown>): Promise<ExecResult> {
    try {
      await browser.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: ['/content-scripts/agent.js'] });
      const res = (await browser.tabs.sendMessage(tabId, { type: 'c4br.agent', ...msg }, { frameId: 0 })) as
        | { ok: true; result: unknown }
        | { ok: false; reason: string; detail?: string }
        | undefined;
      if (!res) return { ok: false, code: 'INTERNAL_ERROR', detail: 'agent did not answer' };
      if (res.ok) return { ok: true, result: res.result };
      const code = res.reason === 'readback_mismatch' ? 'INTERNAL_ERROR' : 'BAD_TARGET';
      return { ok: false, code, detail: res.detail ? `${res.reason}: ${res.detail}` : res.reason };
    } catch (e) {
      return { ok: false, code: 'INTERNAL_ERROR', detail: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Keep the gateway registered on exactly the app origins the browser has granted (queued, #22). */
  const syncGateway = createGatewaySync(
    {
      hasPermission: (o) => browser.permissions.contains({ origins: [o] }),
      isRegistered: async (id) => (await browser.scripting.getRegisteredContentScripts({ ids: [id] })).length > 0,
      unregister: (id) => browser.scripting.unregisterContentScripts({ ids: [id] }),
      register: (id, matches) =>
        browser.scripting.registerContentScripts([{ id, matches, js: ['content-scripts/gateway.js'], runAt: 'document_start', persistAcrossSessions: true }]),
    },
    () => registry.flatMap((a) => a.origins).map(originPermission),
    (e) => console.warn('[C4br] gateway sync failed', e),
  );

  const hostDeps = { now: () => Date.now(), store, hasPermission: (o: string) => browser.permissions.contains({ origins: [o] }) };

  /** The popup's "This tab" section: the active tab's hostname and where it stands. */
  async function tabInfo() {
    const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
    const host = tab?.url ? parseHost(tab.url) : null;
    if (!host) return { host: null };
    const state = await store.read();
    const rule = effectiveRule(host, bundled, state.live, state.settings.rules);
    const allowed = state.settings.allowedHosts.some((p) => matchHost(p, host));
    const permitted = await browser.permissions.contains({ origins: [toOriginPattern(host)] });
    return { host, allowed, permitted, rule };
  }

  /**
   * Popup Diagnostics: read the active tab, only if its hostname is allowed and the browser
   * still holds the permission. Nothing leaves the extension; the result is shown in the popup.
   */
  async function diagnose() {
    const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
    const host = tab?.url ? parseHost(tab.url) : null;
    if (!tab?.id || !host) return { ok: false, detail: 'This tab is not a web page.' };
    const state = await store.read();
    if (!state.settings.allowedHosts.some((p) => matchHost(p, host))) return { ok: false, detail: `${host} is not in your allowed sites.` };
    if (!(await browser.permissions.contains({ origins: [toOriginPattern(host)] }))) return { ok: false, detail: `The browser has no permission for ${host}.` };
    const rule = effectiveRule(host, bundled, state.live, state.settings.rules);
    if (rule.blocked) return { ok: false, detail: `${host} is blocked (${rule.blockedBy}).` };
    const res = await runAgent(tab.id, { op: 'read', include: ['context'], diagnose: true });
    return res.ok ? { ok: true, host, rule, result: res.result } : { ok: false, detail: res.detail ?? res.code };
  }

  /** The live site policy, from the panel every 48 hours (core/live-policy.ts). */
  const POLICY_ORIGIN = import.meta.env.DEV ? 'http://localhost:3000' : 'https://ext.competer.xyz';
  const liveDeps: LivePolicyDeps = {
    now: () => Date.now(),
    store,
    bundled,
    origin: POLICY_ORIGIN,
    hasPermission: (o) => browser.permissions.contains({ origins: [o] }),
    async fetchJson(url) {
      const res = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text.length > 1_000_000) throw new Error('policy too large');
      return JSON.parse(text);
    },
  };
  const refreshLive = (force = false) => refreshLivePolicy(liveDeps, { force }).catch(() => undefined);

  /**
   * "Ready to post" (core/ready.ts): the badge and the popup's list, from the same panel only.
   * This request carries the login cookie (the live policy above deliberately does not).
   */
  const readyDeps: ReadyDeps = {
    now: () => Date.now(),
    store,
    origin: POLICY_ORIGIN,
    hasPermission: (o) => browser.permissions.contains({ origins: [o] }),
    async fetchJson(url) {
      const res = await fetch(url, { credentials: 'include', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10_000) });
      const text = await res.text();
      if (text.length > 100_000) throw new Error('answer too large');
      let body: unknown = null;
      try { body = JSON.parse(text); } catch { body = null; }
      return { status: res.status, body };
    },
    setBadge: async (text) => {
      await browser.action.setBadgeBackgroundColor({ color: '#0b7285' });
      await browser.action.setBadgeText({ text });
    },
  };
  const refreshReadyNow = () => refreshReady(readyDeps).catch(() => undefined);

  browser.alarms.create(LIVE_POLICY_ALARM, { periodInMinutes: LIVE_POLICY_INTERVAL_MS / 60_000 });
  browser.alarms.create(READY_ALARM, { periodInMinutes: READY_INTERVAL_MINUTES });
  browser.alarms.onAlarm.addListener((a) => {
    if (a.name === LIVE_POLICY_ALARM) void refreshLive();
    if (a.name === READY_ALARM) void refreshReadyNow();
  });
  browser.runtime.onInstalled.addListener(() => { void syncGateway(); void refreshLive(); void refreshReadyNow(); });
  browser.runtime.onStartup.addListener(() => { void syncGateway(); void refreshLive(); void refreshReadyNow(); });
  // Connecting the panel grants its origin: fetch the list right away.
  browser.permissions.onAdded.addListener(() => { void syncGateway(); void refreshLive(true); void refreshReadyNow(); });
  browser.permissions.onRemoved.addListener(() => { void syncGateway(); void refreshReadyNow(); });

  browser.runtime.onMessage.addListener((msg: unknown, sender) => {
    const m = msg as { type?: string; data?: unknown; consentId?: string; approve?: boolean; capabilities?: unknown; granted?: boolean };
    const fromExtensionPage = sender.url?.startsWith(browser.runtime.getURL('/')) && !sender.tab?.url?.startsWith('http');

    if (m?.type === 'c4br.gateway' && sender.tab) {
      // The origin comes from the browser, never from the message.
      const origin = sender.origin ?? (sender.url ? new URL(sender.url).origin : undefined);
      return route(deps, m.data, { origin, tabId: sender.tab.id });
    }

    // Only the extension's own pages (consent window, popup) may decide or read state.
    if (!fromExtensionPage) return undefined;

    if (m?.type === 'c4br.consent.get' && typeof m.consentId === 'string') {
      return store.read().then((s) => s.consents.find((c) => c.consentId === m.consentId) ?? null);
    }
    if (m?.type === 'c4br.consent.decide' && typeof m.consentId === 'string') {
      const caps = Array.isArray(m.capabilities) ? (m.capabilities.filter((c) => (CAPABILITIES as readonly string[]).includes(c as string)) as Capability[]) : undefined;
      return decideConsent(deps, m.consentId, { approve: m.approve === true, capabilities: caps, granted: m.granted === true });
    }
    if (m?.type === 'c4br.state.get') {
      return store.read().then((s) => ({
        settings: s.settings, sessions: s.sessions, audit: s.audit.slice(-50).reverse(), registry,
        policy: { bundledVersion: bundled.version, liveVersion: s.live?.version ?? null, liveFetchedAt: s.liveFetchedAt, liveIgnored: s.liveIgnored },
      }));
    }
    if (m?.type === 'c4br.settings.enabled') {
      return store.update((s) => ({ state: { ...s, settings: { ...s.settings, enabled: (m as { enabled?: boolean }).enabled === true } }, result: true }));
    }
    if (m?.type === 'c4br.gateway.sync') return syncGateway().then(() => true);
    // The popup asks on open; it gets the fresh list (or the cleared one) back.
    if (m?.type === 'c4br.ready.get') return refreshReadyNow().then(() => store.read()).then((s) => ({ ready: s.ready, panel: POLICY_ORIGIN }));
    if (m?.type === 'c4br.ready.open' && typeof (m as { id?: unknown }).id === 'string') {
      const id = (m as { id: string }).id;
      if (!/^[0-9a-f-]{36}$/i.test(id)) return Promise.resolve(false);
      return browser.tabs.create({ url: `${POLICY_ORIGIN}/actions/${id}`, active: true }).then(() => true);
    }
    if (m?.type === 'c4br.diagnose') return diagnose();
    if (m?.type === 'c4br.tab.info') return tabInfo();
    if (m?.type === 'c4br.host.allow') return allowHost(hostDeps, (m as { host?: unknown }).host);
    if (m?.type === 'c4br.host.remove') return removeHost(hostDeps, (m as { host?: unknown }).host);
    return undefined;
  });
});
