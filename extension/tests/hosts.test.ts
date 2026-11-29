import { describe, expect, it } from 'vitest';
import { allowHost, removeHost } from '../core/hosts';
import { Store, memoryKV } from '../core/storage/store';

const setup = (granted: string[] = []) => {
  const g = new Set(granted);
  return { store: new Store(memoryKV()), now: () => 1, hasPermission: async (o: string) => g.has(o) };
};

describe('allowHost / removeHost (popup)', () => {
  it('adds a host only after the browser granted it, and audits it', async () => {
    const d = setup(['https://www.reddit.com/*']);
    expect(await allowHost(d, 'WWW.REDDIT.COM')).toEqual({ ok: true, allowedHosts: ['www.reddit.com'] });
    expect(await allowHost(d, 'www.reddit.com')).toEqual({ ok: true, allowedHosts: ['www.reddit.com'] });
    const s = await d.store.read();
    expect(s.audit.map((a) => a.kind)).toEqual(['host.allow', 'host.allow']);
  });
  it('refuses without the browser permission, hard-blocked hosts and junk', async () => {
    const d = setup(['https://accounts.google.com/*']);
    expect(await allowHost(d, 'www.reddit.com')).toEqual({ ok: false, reason: 'no_permission' });
    expect(await allowHost(d, 'accounts.google.com')).toEqual({ ok: false, reason: 'blocked' });
    for (const h of ['*.reddit.com', 'https://x.com', 'localhost', '', 42]) expect(await allowHost(d, h)).toMatchObject({ ok: false, reason: 'invalid' });
    expect((await d.store.read()).settings.allowedHosts).toEqual([]);
  });
  it('removes a host and audits it', async () => {
    const d = setup(['https://www.reddit.com/*']);
    await allowHost(d, 'www.reddit.com');
    expect(await removeHost(d, 'www.reddit.com')).toEqual({ ok: true, allowedHosts: [] });
    expect((await d.store.read()).audit.at(-1)).toMatchObject({ kind: 'host.remove', host: 'www.reddit.com' });
  });
});
