import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import bundledJson from '../site-policy.json';
import { evaluate, type EvaluateInput } from '../core/policy/evaluate';
import { BundledPolicySchema } from '../core/policy/site-policy';
import { emptyLimitState, stampAttempt } from '../core/policy/limits';
import { matchHost, parseHost } from '../core/policy/hostname';
import { CAPABILITIES, CHANNEL, REQUIRED_GRADE, type Capability } from '../core/protocol';

const NOW = Date.UTC(2026, 10, 29, 12);
const bundled = BundledPolicySchema.parse(bundledJson);
const ORIGIN = 'https://ext.competer.xyz';

function base(over: Partial<EvaluateInput> = {}, raw: Record<string, unknown> = {}): EvaluateInput {
  return {
    now: NOW,
    raw: { channel: CHANNEL, v: 1, msgId: 'm1', ts: NOW, dir: 'p2e', kind: 'fill', appId: 'competer-ext', sessionId: 's1', nonce: 'n1', payload: {}, ...raw },
    sender: { origin: ORIGIN, tabId: 7 },
    registry: [{ appId: 'competer-ext', origins: [ORIGIN], capabilities: ['page.read', 'page.fill', 'page.navigate'] }],
    sessions: [{ sessionId: 's1', appId: 'competer-ext', tabId: 7, expiresAt: NOW + 60_000, capabilities: ['page.read', 'page.fill', 'page.navigate'] }],
    settings: { enabled: true, allowedHosts: ['www.reddit.com', '*.example.org'], maxGrade: 1, rules: [] },
    capability: 'page.fill',
    targetUrl: 'https://www.reddit.com/r/SaaS/comments/abc',
    browserHasPermission: true,
    tabInScope: true,
    bundled,
    live: null,
    limits: emptyLimitState(),
    ...over,
  };
}

const code = (i: EvaluateInput) => { const d = evaluate(i); return d.allow ? 'ALLOW' : d.code; };

describe('evaluate: every step denies on its own', () => {
  it('allows the happy path', () => expect(code(base())).toBe('ALLOW'));
  it.each<[string, EvaluateInput]>([
    ['KILL_SWITCH', base({ settings: { enabled: false, allowedHosts: ['www.reddit.com'], maxGrade: 1, rules: [] } })],
    ['BAD_ENVELOPE', base({}, { channel: 'bridge.v1' })],
    ['BAD_ENVELOPE', base({ raw: 'hello' })],
    ['STALE', base({}, { ts: NOW - 31_000 })],
    ['APP_UNKNOWN', base({}, { appId: 'someone-else' })],
    ['APP_ORIGIN_MISMATCH', base({ sender: { origin: 'https://evil.com', tabId: 7 } })],
    ['APP_ORIGIN_MISMATCH', base({ sender: { origin: undefined, tabId: 7 } })],
    ['SESSION_MISSING', base({}, { sessionId: 'nope' })],
    ['SESSION_EXPIRED', base({ now: NOW + 61_000 }, { ts: NOW + 61_000 })],
    ['SESSION_WRONG_TAB', base({ sender: { origin: ORIGIN, tabId: 8 } })],
    ['CAPABILITY_DENIED', base({ capability: 'page.submit' })],
    ['BAD_TARGET', base({ targetUrl: 'about:blank' })],
    ['HOST_BLOCKED', base({ targetUrl: 'https://accounts.google.com/x', settings: { enabled: true, allowedHosts: ['accounts.google.com'], maxGrade: 1, rules: [] } })],
    ['HOST_DENIED', base({ targetUrl: 'https://evil.com/?q=www.reddit.com' })],
    ['HOST_DENIED', base({ targetUrl: 'https://www.reddit.com.evil.com/' })],
    ['BROWSER_PERMISSION_MISSING', base({ browserHasPermission: false })],
    ['TAB_OUT_OF_SCOPE', base({ tabInScope: false })],
    ['GRADE_TOO_HIGH', base({ settings: { enabled: true, allowedHosts: ['www.reddit.com'], maxGrade: 0, rules: [] } })],
    ['GRADE_TOO_HIGH', base({ targetUrl: 'https://www.linkedin.com/feed/', settings: { enabled: true, allowedHosts: ['www.linkedin.com'], maxGrade: 1, rules: [] } })],
    ['COOLDOWN', base({ limits: stampAttempt(emptyLimitState(), 'fill', 'www.reddit.com', NOW - 1000) })],
  ])('%s', (expected, input) => expect(code(input)).toBe(expected));

  it('page.submit can never pass in R1, even if every grant includes it', () => {
    const caps: Capability[] = [...CAPABILITIES];
    const i = base({
      capability: 'page.submit',
      registry: [{ appId: 'competer-ext', origins: [ORIGIN], capabilities: caps }],
      sessions: [{ sessionId: 's1', appId: 'competer-ext', tabId: 7, expiresAt: NOW + 60_000, capabilities: caps }],
      settings: { enabled: true, allowedHosts: ['www.reddit.com'], maxGrade: 2, rules: [] },
    });
    expect(code(i)).toBe('GRADE_TOO_HIGH');
  });

  it('a thrown error denies instead of failing open', () => {
    const i = base();
    Object.defineProperty(i, 'settings', { get() { throw new Error('storage broke'); } });
    expect(code(i)).toBe('INTERNAL_ERROR');
  });
});

describe('evaluate: the subset property', () => {
  it('for any inputs, an allowed action is within the user grant, the app grant, the allowlist and the grade', () => {
    const capArb = fc.constantFrom(...CAPABILITIES);
    const hostArb = fc.constantFrom('www.reddit.com', 'forum.example.org', 'evil.com', 'www.linkedin.com', 'accounts.google.com');
    const patArb = fc.constantFrom('www.reddit.com', '*.example.org', 'evil.com', 'www.linkedin.com', 'accounts.google.com');
    fc.assert(
      fc.property(
        capArb, hostArb, fc.subarray([...CAPABILITIES]), fc.subarray([...CAPABILITIES]), fc.array(patArb, { maxLength: 4 }), fc.constantFrom(0, 1, 2), fc.boolean(), fc.boolean(),
        (cap, host, appCaps, userCaps, allowed, maxGrade, perm, scope) => {
          const i = base({
            capability: cap,
            targetUrl: `https://${host}/path`,
            registry: [{ appId: 'competer-ext', origins: [ORIGIN], capabilities: appCaps }],
            sessions: [{ sessionId: 's1', appId: 'competer-ext', tabId: 7, expiresAt: NOW + 60_000, capabilities: userCaps }],
            settings: { enabled: true, allowedHosts: allowed, maxGrade: maxGrade as 0 | 1 | 2, rules: [] },
            browserHasPermission: perm,
            tabInScope: scope,
          });
          const d = evaluate(i);
          if (!d.allow) return true;
          const h = parseHost(i.targetUrl)!;
          return (
            appCaps.includes(cap) && userCaps.includes(cap) && allowed.some((p) => matchHost(p, h)) &&
            REQUIRED_GRADE[cap] <= maxGrade && REQUIRED_GRADE[cap] <= d.rule.maxGrade && perm && scope && !d.rule.blocked
          );
        },
      ),
      { numRuns: 3000 },
    );
  });
});
