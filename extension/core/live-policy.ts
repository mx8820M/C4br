/**
 * The live site policy (docs/PLAN.md, Site policy C9): fetched from the panel every 48 hours.
 *
 * It may only block, lower limits, or recommend destinations; `effectiveRule` ignores anything
 * looser than the bundled ceiling, so a broken or forged list can at worst over-block. On top:
 *   - nothing is fetched unless the browser already holds permission for the panel's origin
 *     (the user connected the app);
 *   - invalid data is rejected whole and the last good copy stays;
 *   - a list with a LOWER version than the one stored is refused (no rolling back a block).
 */
import { effectiveRule, parseLivePolicy, type BundledPolicy, type LivePolicy } from './policy/site-policy';
import type { Store } from './storage/store';

export const LIVE_POLICY_PATH = '/api/public/site-policy';
export const LIVE_POLICY_INTERVAL_MS = 48 * 60 * 60 * 1000;
export const LIVE_POLICY_ALARM = 'c4br-live-policy';

export interface LivePolicyDeps {
  now(): number;
  store: Store;
  bundled: BundledPolicy;
  /** The panel origin, e.g. https://ext.competer.xyz. */
  origin: string;
  hasPermission(originPattern: string): Promise<boolean>;
  fetchJson(url: string): Promise<unknown>;
}

export type RefreshResult =
  | { status: 'skipped'; reason: 'no_permission' | 'fresh' }
  | { status: 'updated' | 'unchanged'; version: number; ignored: number }
  | { status: 'invalid' | 'older' | 'error'; detail?: string };

/** How many values in a live list try to loosen the bundled ceiling (they are ignored). */
export function countLoosening(live: LivePolicy, bundled: BundledPolicy): number {
  let n = 0;
  for (const r of live.rules) {
    const sample = r.host.startsWith('*.') ? `x.${r.host.slice(2)}` : r.host;
    n += effectiveRule(sample, bundled, { ...live, rules: [r] }).ignored.length;
  }
  return n;
}

export function isDue(fetchedAt: number | null, now: number): boolean {
  return fetchedAt === null || now - fetchedAt >= LIVE_POLICY_INTERVAL_MS;
}

export async function refreshLivePolicy(deps: LivePolicyDeps, opts: { force?: boolean } = {}): Promise<RefreshResult> {
  const state = await deps.store.read();
  if (!opts.force && !isDue(state.liveFetchedAt, deps.now())) return { status: 'skipped', reason: 'fresh' };
  if (!(await deps.hasPermission(`${deps.origin}/*`))) return { status: 'skipped', reason: 'no_permission' };

  let raw: unknown;
  try {
    raw = await deps.fetchJson(`${deps.origin}${LIVE_POLICY_PATH}`);
  } catch (e) {
    return { status: 'error', detail: e instanceof Error ? e.message : String(e) };
  }
  const live = parseLivePolicy(raw);
  if (!live) return { status: 'invalid' };

  const now = deps.now();
  return deps.store.update((s) => {
    if (s.live && live.version < s.live.version) return { state: s, result: { status: 'older' } as RefreshResult };
    const ignored = countLoosening(live, deps.bundled);
    const unchanged = s.live?.version === live.version;
    return {
      state: { ...s, live, liveFetchedAt: now, liveIgnored: ignored },
      result: { status: unchanged ? 'unchanged' : 'updated', version: live.version, ignored },
    };
  });
}
