import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import bundledJson from '../site-policy.json';
import { BundledPolicySchema, effectiveRule, parseLivePolicy, type BundledPolicy, type LivePolicy, type LiveRule } from '../core/policy/site-policy';
import { isHardBlocked } from '../core/policy/blocklist';
import { RELEASE_MAX_GRADE } from '../core/protocol';

const bundled: BundledPolicy = BundledPolicySchema.parse(bundledJson);
const live = (rules: LiveRule[]): LivePolicy => ({ version: 1, issuedAt: '2026-11-29T00:00:00Z', rules, recommended: [] });

describe('bundled site-policy.json', () => {
  it('is valid and never exceeds the release grade', () => {
    expect(bundled.defaults.maxGrade).toBeLessThanOrEqual(RELEASE_MAX_GRADE);
    for (const r of bundled.rules) expect(r.maxGrade).toBeLessThanOrEqual(RELEASE_MAX_GRADE);
  });
  it('keeps native providers read-only', () => {
    for (const h of ['www.linkedin.com', 'x.com', 'web.telegram.org', 'www.instagram.com', 'web.whatsapp.com', 'www.facebook.com', 'discord.com']) {
      expect(effectiveRule(h, bundled, null).maxGrade).toBe(0);
    }
  });
});

describe('effectiveRule', () => {
  it('uses the defaults for an unknown host', () => {
    const r = effectiveRule('forum.example.org', bundled, null);
    expect(r).toMatchObject({ ...bundled.defaults, blocked: false, ignored: [] });
  });
  it('live can tighten', () => {
    const r = effectiveRule('www.reddit.com', bundled, live([{ host: 'www.reddit.com', dailyCap: 2, minSpacingSeconds: 3600, maxGrade: 0 }]));
    expect(r).toMatchObject({ dailyCap: 2, minSpacingSeconds: 3600, maxGrade: 0 });
    expect(r.ignored).toEqual([]);
  });
  it('live can never loosen; attempts are reported', () => {
    const r = effectiveRule('www.reddit.com', bundled, live([{ host: 'www.reddit.com', dailyCap: 500, minSpacingSeconds: 1, maxGrade: 2 }]));
    expect(r).toMatchObject({ dailyCap: 5, minSpacingSeconds: 600, maxGrade: 1 });
    expect(r.ignored.map((i) => i.field).sort()).toEqual(['dailyCap', 'maxGrade', 'minSpacingSeconds']);
  });
  it('live can block, and cannot unblock a hard-blocked host', () => {
    expect(effectiveRule('forum.example.org', bundled, live([{ host: '*.example.org', blocked: true }])).blockedBy).toBe('live');
    const r = effectiveRule('accounts.google.com', bundled, live([{ host: 'accounts.google.com', blocked: false }]));
    expect(r.blocked).toBe(true);
    expect(r.blockedBy).toBe('hard');
    expect(r.ignored[0]).toMatchObject({ field: 'blocked', reason: 'cannot_unblock' });
  });
  it('user rules tighten too', () => {
    expect(effectiveRule('www.reddit.com', bundled, null, [{ host: 'www.reddit.com', dailyCap: 1 }]).dailyCap).toBe(1);
    expect(effectiveRule('www.reddit.com', bundled, null, [{ host: 'www.reddit.com', dailyCap: 99 }]).dailyCap).toBe(5);
  });
  it('rejects a malformed live policy whole', () => {
    expect(parseLivePolicy({ version: 1, issuedAt: 'x', rules: [], recommended: [] })).toBeNull();
    expect(parseLivePolicy({ version: 1, issuedAt: '2026-11-29T00:00:00Z', rules: [{ host: '*' }], recommended: [] })).toBeNull();
  });
  it('hard blocklist covers sign-in, payment, stores and government', () => {
    for (const h of ['accounts.google.com', 'www.paypal.com', 'addons.mozilla.org', 'www.irs.gov', 'www.service.gov.uk', 'my.1password.com']) expect(isHardBlocked(h)).toBe(true);
    expect(isHardBlocked('www.reddit.com')).toBe(false);
    expect(isHardBlocked('notgov.com')).toBe(false);
    expect(isHardBlocked('paypal.com.evil.net')).toBe(false);
  });

  it('property: the effective rule is never looser than the ceiling, whatever live and user say', () => {
    const hosts = ['www.reddit.com', 'forum.example.org', 'x.com', 'a.b.example.org'];
    const pat = fc.constantFrom('www.reddit.com', '*.example.org', 'forum.example.org', 'x.com', '*.b.example.org');
    const rule = fc.record(
      { host: pat, blocked: fc.boolean(), maxGrade: fc.constantFrom(0, 1, 2), dailyCap: fc.integer({ min: 0, max: 10000 }), minSpacingSeconds: fc.integer({ min: 0, max: 86400 }) },
      { requiredKeys: ['host'] },
    ) as fc.Arbitrary<LiveRule>;
    fc.assert(
      fc.property(fc.constantFrom(...hosts), fc.array(rule, { maxLength: 6 }), fc.array(rule, { maxLength: 6 }), (host, liveRules, userRules) => {
        const ceiling = effectiveRule(host, bundled, null);
        const r = effectiveRule(host, bundled, live(liveRules), userRules);
        return (
          r.maxGrade <= ceiling.maxGrade &&
          r.maxGrade <= RELEASE_MAX_GRADE &&
          r.dailyCap <= ceiling.dailyCap &&
          r.minSpacingSeconds >= ceiling.minSpacingSeconds &&
          (!ceiling.blocked || r.blocked)
        );
      }),
      { numRuns: 2000 },
    );
  });
});
