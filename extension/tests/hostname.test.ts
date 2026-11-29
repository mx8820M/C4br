import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { isValidPattern, matchHost, mostSpecific, parseHost } from '../core/policy/hostname';

describe('parseHost', () => {
  it('takes the hostname from the URL parser, lowercased', () => {
    expect(parseHost('https://WWW.Reddit.com/r/SaaS?x=1')).toBe('www.reddit.com');
    expect(parseHost('https://www.reddit.com./r/x')).toBe('www.reddit.com');
  });
  it('rejects non-web schemes and junk', () => {
    for (const u of ['about:blank', 'file:///etc/passwd', 'moz-extension://abc/x', 'chrome://settings', 'data:text/html,hi', 'javascript:alert(1)', 'not a url', 'https://localhost/']) {
      expect(parseHost(u)).toBeNull();
    }
  });
});

describe('matchHost', () => {
  it('matches exact hosts only', () => {
    expect(matchHost('www.reddit.com', 'www.reddit.com')).toBe(true);
    expect(matchHost('www.reddit.com', 'old.reddit.com')).toBe(false);
    expect(matchHost('reddit.com', 'www.reddit.com')).toBe(false);
  });
  it('wildcards match subdomains, never the apex', () => {
    expect(matchHost('*.example.org', 'forum.example.org')).toBe(true);
    expect(matchHost('*.example.org', 'a.b.example.org')).toBe(true);
    expect(matchHost('*.example.org', 'example.org')).toBe(false);
    expect(matchHost('*.example.org', 'badexample.org')).toBe(false);
  });
  it('the classic tricks never match', () => {
    const tricks = ['https://evil.com/?ref=www.reddit.com', 'https://www.reddit.com.evil.com/', 'https://evil.com/www.reddit.com', 'https://www.reddit.com@evil.com/', 'https://evil.com#www.reddit.com'];
    for (const u of tricks) expect(matchHost('www.reddit.com', parseHost(u) ?? '')).toBe(false);
  });
  it('rejects invalid patterns', () => {
    for (const p of ['*', '*.com.', 'a*.b.com', '*.*.b.com', 'com', '', 'www.reddit.com/path', 'https://x.com']) expect(isValidPattern(p)).toBe(false);
  });
  it('property: a trusted host embedded anywhere in another URL never matches', () => {
    const label = fc.stringMatching(/^[a-z][a-z0-9]{0,10}$/);
    fc.assert(
      fc.property(label, label, label, (a, b, evil) => {
        const trusted = `${a}.${b}.com`;
        fc.pre(evil !== a);
        const urls = [`https://${evil}.net/?q=${trusted}`, `https://${trusted}.${evil}.net/`, `https://${evil}.net/${trusted}`];
        return urls.every((u) => !matchHost(trusted, parseHost(u) ?? ''));
      }),
    );
  });
});

describe('mostSpecific', () => {
  it('prefers an exact host over a wildcard, and a longer suffix over a shorter one', () => {
    const rules = [{ host: '*.example.org', id: 1 }, { host: '*.forum.example.org', id: 2 }, { host: 'x.forum.example.org', id: 3 }];
    expect(mostSpecific(rules, 'x.forum.example.org')?.id).toBe(3);
    expect(mostSpecific(rules, 'y.forum.example.org')?.id).toBe(2);
    expect(mostSpecific(rules, 'z.example.org')?.id).toBe(1);
    expect(mostSpecific(rules, 'example.org')).toBeUndefined();
  });
});
