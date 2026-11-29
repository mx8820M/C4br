/**
 * Reddit: www.reddit.com and old.reddit.com.
 *
 * Rules come from Reddit's own JSON (`/r/<sub>/about/rules.json`), fetched same-origin inside
 * the user's tab, instead of scraping markup that changes often. Limits Reddit documents
 * (title 300, post 40,000, comment 10,000) are declared only as a last resort.
 */
import type { Adapter } from './types';

const SUB = /^\/r\/([A-Za-z0-9_]{2,21})(?:\/|$)/;

export function subredditOf(path: string): string | null {
  return SUB.exec(path)?.[1] ?? null;
}

interface RulesJson {
  rules?: Array<{ short_name?: string; description?: string }>;
}

export const reddit: Adapter = {
  id: 'reddit',
  version: 1,
  hosts: ['www.reddit.com', 'old.reddit.com'],
  readMeta({ url }) {
    const sub = subredditOf(url.pathname);
    return { community: sub ? `r/${sub}` : null };
  },
  async readRules({ url, fetch }) {
    const sub = subredditOf(url.pathname);
    if (!sub) return null;
    const res = await fetch(`/r/${sub}/about/rules.json`, { credentials: 'include', headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const json = (await res.json()) as RulesJson;
    const rules = (json.rules ?? [])
      .slice(0, 30)
      .map((r, i) => `${i + 1}. ${(r.short_name ?? '').trim()}${r.description ? ` — ${r.description.trim()}` : ''}`);
    return rules.length ? { text: rules.join('\n'), source: 'api', url: `https://${url.hostname}/r/${sub}/about/rules` } : null;
  },
  declaredLimit(el) {
    const name = `${el.getAttribute('name') ?? ''} ${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('placeholder') ?? ''}`.toLowerCase();
    if (/title/.test(name)) return { maxChars: 300 };
    if (/comment|reply/.test(name)) return { maxChars: 10_000 };
    return { maxChars: 40_000 };
  },
  readContext({ doc }) {
    const title = doc.querySelector('h1, [slot="title"]')?.textContent?.trim() ?? doc.title;
    const body = doc.querySelector('[slot="text-body"], [data-test-id="post-content"], .usertext-body, shreddit-post') ?? null;
    return { title, text: (body as HTMLElement | null)?.innerText ?? body?.textContent ?? '' };
  },
};
