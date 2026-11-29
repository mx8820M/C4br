/**
 * The hard blocklist: compiled in, nobody overrides it, not the user, not an admin, not a
 * live policy. It only ever removes access (docs/PLAN.md, Site policy).
 *
 * The extension is allowlist-first anyway (it can only act where the user allowed a
 * hostname), so this list is a second wall for the places where a mistake would be worst:
 * signing in, paying, managing passwords, government, and extension stores. Banks cannot be
 * listed one by one: they are protected by the allowlist itself, and admins can add any host
 * to the live policy's blocks.
 */
import { isValidHost, matchHost } from './hostname';

export const HARD_BLOCKLIST: readonly string[] = [
  // Identity providers and account pages
  'accounts.google.com',
  'myaccount.google.com',
  'login.microsoftonline.com',
  'login.live.com',
  'account.microsoft.com',
  'appleid.apple.com',
  'id.apple.com',
  '*.okta.com',
  '*.auth0.com',
  // Payment
  'paypal.com',
  '*.paypal.com',
  'checkout.stripe.com',
  'dashboard.stripe.com',
  'pay.google.com',
  // Password managers
  'vault.bitwarden.com',
  '*.1password.com',
  'lastpass.com',
  '*.lastpass.com',
  // Extension stores (an extension must never act on them)
  'addons.mozilla.org',
  'chromewebstore.google.com',
  'chrome.google.com',
  // Government
  '*.gov',
  '*.gov.uk',
  '*.gv.at',
  '*.bund.de',
  '*.europa.eu',
  // CompeteR's own sign-in and admin surfaces are reached through the apps, never acted on
  'supabase.com',
  '*.supabase.co',
];

/**
 * True when the host is hard-blocked. Unlike user patterns, a blocklist wildcard may name a
 * whole public suffix (`*.gov`), so it uses its own suffix test. An invalid host is blocked.
 */
export function isHardBlocked(host: string): boolean {
  if (!isValidHost(host)) return true;
  return HARD_BLOCKLIST.some((pattern) =>
    pattern.startsWith('*.') ? host.endsWith(pattern.slice(1)) : matchHost(pattern, host),
  );
}
