/**
 * The user adding or removing a site themselves, from the popup.
 *
 * The popup asks the browser first (`permissions.request`, from the user's click); this only
 * records the result. A host is added only if it is a valid hostname, not hard-blocked, and the
 * browser really holds the permission. Every change is audited.
 */
import { isValidHost, toOriginPattern } from './policy/hostname';
import { isHardBlocked } from './policy/blocklist';
import { appendAudit, newId } from './audit';
import type { Store } from './storage/store';

export interface HostDeps {
  now(): number;
  store: Store;
  hasPermission(originPattern: string): Promise<boolean>;
}

export type HostResult = { ok: true; allowedHosts: string[] } | { ok: false; reason: 'invalid' | 'blocked' | 'no_permission' };

export async function allowHost(deps: HostDeps, rawHost: unknown): Promise<HostResult> {
  const host = typeof rawHost === 'string' ? rawHost.toLowerCase() : '';
  if (!isValidHost(host)) return { ok: false, reason: 'invalid' };
  if (isHardBlocked(host)) return { ok: false, reason: 'blocked' };
  if (!(await deps.hasPermission(toOriginPattern(host)))) return { ok: false, reason: 'no_permission' };
  const now = deps.now();
  const allowedHosts = await deps.store.update((s) => {
    const hosts = s.settings.allowedHosts.includes(host) ? s.settings.allowedHosts : [...s.settings.allowedHosts, host];
    const audit = appendAudit(s.audit, { id: newId('au', now), at: now, appId: null, origin: 'popup', kind: 'host.allow', host, outcome: 'done' });
    return { state: { ...s, settings: { ...s.settings, allowedHosts: hosts }, audit }, result: hosts };
  });
  return { ok: true, allowedHosts };
}

/** Remove from the list. The popup also removes the browser permission. */
export async function removeHost(deps: HostDeps, rawHost: unknown): Promise<HostResult> {
  const host = typeof rawHost === 'string' ? rawHost.toLowerCase() : '';
  const now = deps.now();
  const allowedHosts = await deps.store.update((s) => {
    const hosts = s.settings.allowedHosts.filter((h) => h !== host);
    const audit = appendAudit(s.audit, { id: newId('au', now), at: now, appId: null, origin: 'popup', kind: 'host.remove', host, outcome: 'done' });
    return { state: { ...s, settings: { ...s.settings, allowedHosts: hosts }, audit }, result: hosts };
  });
  return { ok: true, allowedHosts };
}
