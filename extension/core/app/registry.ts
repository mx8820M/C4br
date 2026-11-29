/**
 * The bundled app registry: which web apps may talk to the extension at all, from which
 * exact origins, and the most each may ever ask for. A new app or origin needs a release
 * (and is visible in this public repo).
 */
import type { AppEntry } from '../policy/evaluate';

export const PROD_REGISTRY: readonly AppEntry[] = [
  {
    appId: 'competer-ext',
    origins: ['https://ext.competer.xyz'],
    capabilities: ['page.read', 'page.fill', 'page.navigate'],
  },
];

/** Development builds also accept the panel on localhost. Never in a store build. */
export const DEV_REGISTRY: readonly AppEntry[] = [
  {
    appId: 'competer-ext',
    origins: ['https://ext.competer.xyz', 'http://localhost:3000'],
    capabilities: ['page.read', 'page.fill', 'page.navigate'],
  },
];

/** The browser permission pattern for an app origin, e.g. `https://ext.competer.xyz/*`. */
export const originPermission = (origin: string): string => `${origin}/*`;
