/**
 * Hostname parsing and matching: the security primitive the whole allowlist rests on.
 *
 * Rule: a permission never depends on searching text. `url.includes('reddit.com')` also
 * matches `https://evil.com/?q=reddit.com` and `https://reddit.com.evil.com/`. We always let
 * the browser's URL parser decide where the hostname ends, then compare labels exactly
 * (docs/THREAT-MODEL.md, "sloppy matching as a security hole").
 */

/** One DNS label: lowercase letters, digits, hyphens (punycode `xn--` included), 1–63 chars. */
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * The hostname of an http(s) URL, lowercased and without a trailing dot, or null.
 * Anything else (about:, file:, data:, moz-extension:, chrome:, …) returns null.
 */
export function parseHost(url: string): string | null {
  if (typeof url !== 'string' || url.length > 4096) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  return isValidHost(host) ? host : null;
}

/** A syntactically valid DNS hostname (at least two labels, no wildcard). */
export function isValidHost(host: string): boolean {
  if (host.length === 0 || host.length > 253) return false;
  const labels = host.split('.');
  return labels.length >= 2 && labels.every((l) => LABEL.test(l));
}

/**
 * A host pattern is either an exact hostname (`www.reddit.com`) or `*.` followed by a
 * hostname (`*.discourse.example.org`), which matches **subdomains only**, never the
 * apex itself. A bare `*`, a wildcard in the middle, or a single label is invalid.
 */
export function isValidPattern(pattern: string): boolean {
  if (typeof pattern !== 'string') return false;
  if (pattern.startsWith('*.')) return isValidHost(pattern.slice(2));
  return isValidHost(pattern);
}

/** Does `host` (already parsed) match `pattern`? Invalid input never matches. */
export function matchHost(pattern: string, host: string): boolean {
  if (!isValidPattern(pattern) || !isValidHost(host)) return false;
  if (pattern.startsWith('*.')) {
    const base = pattern.slice(2);
    return host.endsWith('.' + base);
  }
  return host === pattern;
}

/**
 * How specific a pattern is, for choosing between several matches: an exact host beats any
 * wildcard, and a longer suffix beats a shorter one.
 */
export function specificity(pattern: string): number {
  const exact = !pattern.startsWith('*.');
  const labels = (exact ? pattern : pattern.slice(2)).split('.').length;
  return labels * 2 + (exact ? 1 : 0);
}

/** The most specific item whose `host` pattern matches, or undefined. */
export function mostSpecific<T extends { host: string }>(items: readonly T[], host: string): T | undefined {
  let best: T | undefined;
  for (const item of items) {
    if (!matchHost(item.host, host)) continue;
    if (!best || specificity(item.host) > specificity(best.host)) best = item;
  }
  return best;
}

/** Every item whose `host` pattern matches. */
export function allMatching<T extends { host: string }>(items: readonly T[], host: string): T[] {
  return items.filter((item) => matchHost(item.host, host));
}

/** The browser permission origin for a host pattern, e.g. `https://*.example.org/*`. */
export function toOriginPattern(pattern: string): string {
  return `https://${pattern}/*`;
}
