/**
 * Pick the adapter for a page: host-matched adapters first (most specific pattern wins),
 * then software detectors, then the generic fallback.
 */
import { matchHost, specificity } from '../policy/hostname';
import type { Adapter } from './types';
import { generic } from './generic';
import { reddit } from './reddit';
import { discourse } from './discourse';
import { producthunt } from './producthunt';
import { indiehackers } from './indiehackers';

export const ADAPTERS: readonly Adapter[] = [reddit, producthunt, indiehackers, discourse];

export function pickAdapter(host: string, doc: Document, adapters: readonly Adapter[] = ADAPTERS): Adapter {
  let best: { a: Adapter; s: number } | null = null;
  for (const a of adapters) {
    for (const h of a.hosts) {
      if (matchHost(h, host) && (!best || specificity(h) > best.s)) best = { a, s: specificity(h) };
    }
  }
  if (best) return best.a;
  for (const a of adapters) if (a.detect?.(doc)) return a;
  return generic;
}
