/**
 * The brain: holds every rule, checks every request, keeps the log. No website can reach it
 * except through a gateway, and every gateway message goes through `route`.
 */
import { browser } from 'wxt/browser';
import bundledJson from '../site-policy.json';
import { decideConsent, route, type RouterDeps } from '../core/router';
import { Store } from '../core/storage/store';
import { BundledPolicySchema } from '../core/policy/site-policy';
import { DEV_REGISTRY, PROD_REGISTRY, originPermission } from '../core/app/registry';
import { CAPABILITIES, type Capability } from '../core/protocol';

export const GATEWAY_SCRIPT_ID = 'c4br-gateway';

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
    async execute(capability, _request, target) {
      if (capability === 'page.navigate') {
        const tab = await browser.tabs.create({ url: target.url, active: true });
        return { ok: true, result: { tabId: tab.id ?? null } };
      }
      // page.read / page.fill arrive with the agent and adapters (R1 step 5–6).
      return { ok: false, code: 'NOT_AVAILABLE', detail: `${capability} lands with the agent` };
    },
  };

  /** Keep the gateway registered on exactly the app origins the browser has granted. */
  async function syncGateway() {
    const origins = registry.flatMap((a) => a.origins).map(originPermission);
    const granted: string[] = [];
    for (const o of origins) if (await browser.permissions.contains({ origins: [o] })) granted.push(o);
    const existing = await browser.scripting.getRegisteredContentScripts({ ids: [GATEWAY_SCRIPT_ID] });
    if (existing.length) await browser.scripting.unregisterContentScripts({ ids: [GATEWAY_SCRIPT_ID] });
    if (granted.length) {
      await browser.scripting.registerContentScripts([
        { id: GATEWAY_SCRIPT_ID, matches: granted, js: ['content-scripts/gateway.js'], runAt: 'document_start', persistAcrossSessions: true },
      ]);
    }
  }

  browser.runtime.onInstalled.addListener(() => void syncGateway());
  browser.runtime.onStartup.addListener(() => void syncGateway());
  browser.permissions.onAdded.addListener(() => void syncGateway());
  browser.permissions.onRemoved.addListener(() => void syncGateway());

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
      return store.read().then((s) => ({ settings: s.settings, sessions: s.sessions, audit: s.audit.slice(-50).reverse(), registry }));
    }
    if (m?.type === 'c4br.settings.enabled') {
      return store.update((s) => ({ state: { ...s, settings: { ...s.settings, enabled: (m as { enabled?: boolean }).enabled === true } }, result: true }));
    }
    if (m?.type === 'c4br.gateway.sync') return syncGateway().then(() => true);
    return undefined;
  });
});
