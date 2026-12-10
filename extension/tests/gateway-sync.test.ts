import { describe, expect, it } from 'vitest';
import { GATEWAY_SCRIPT_ID, createGatewaySync, type ScriptingApi } from '../core/gateway-sync';

/** A fake `browser.scripting` that, like the real one, refuses a second script with the same id. */
function fakeApi(granted: Set<string>) {
  const registered = new Map<string, string[]>();
  const tick = () => new Promise((r) => setTimeout(r, 1));
  const api: ScriptingApi = {
    hasPermission: async (o) => { await tick(); return granted.has(o); },
    isRegistered: async (id) => { await tick(); return registered.has(id); },
    unregister: async (id) => { await tick(); registered.delete(id); },
    register: async (id, matches) => {
      await tick();
      if (registered.has(id)) throw new Error(`Duplicate script ID '${id}'`);
      registered.set(id, matches);
    },
  };
  return { api, registered };
}

describe('gateway sync (#22)', () => {
  it('overlapping syncs end with one registration and no error', async () => {
    const { api, registered } = fakeApi(new Set(['https://ext.competer.xyz/*']));
    const errors: unknown[] = [];
    const sync = createGatewaySync(api, () => ['https://ext.competer.xyz/*'], (e) => errors.push(e));
    await Promise.all([sync(), sync(), sync()]);
    expect(errors).toEqual([]);
    expect(registered.get(GATEWAY_SCRIPT_ID)).toEqual(['https://ext.competer.xyz/*']);
  });
  it('unregisters when no app origin is granted any more', async () => {
    const granted = new Set(['https://ext.competer.xyz/*']);
    const { api, registered } = fakeApi(granted);
    const sync = createGatewaySync(api, () => ['https://ext.competer.xyz/*'], () => undefined);
    await sync();
    granted.clear();
    await sync();
    expect(registered.has(GATEWAY_SCRIPT_ID)).toBe(false);
  });
  it('a failing sync is logged and the next one still runs', async () => {
    const { api, registered } = fakeApi(new Set(['https://ext.competer.xyz/*']));
    let fail = true;
    const flaky: ScriptingApi = { ...api, register: async (id, m) => { if (fail) { fail = false; throw new Error('boom'); } return api.register(id, m); } };
    const errors: unknown[] = [];
    const sync = createGatewaySync(flaky, () => ['https://ext.competer.xyz/*'], (e) => errors.push(e));
    await expect(sync()).resolves.toBeUndefined();
    await sync();
    expect(errors).toHaveLength(1);
    expect(registered.has(GATEWAY_SCRIPT_ID)).toBe(true);
  });
});
