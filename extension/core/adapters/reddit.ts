/**
 * Reddit: www.reddit.com and old.reddit.com.
 *
 * Rules come from Reddit's own JSON (`/r/<sub>/about/rules.json`), fetched same-origin inside
 * the user's tab, instead of scraping markup that changes often. Limits Reddit documents
 * (title 300, post 40,000, comment 10,000) are declared only as a last resort. A thread's
 * signals (0.2.0) come from the same JSON API (`/comments/<id>.json`), for the same reason.
 */
import type { Adapter } from './types';
import { toCount, toIso } from '../agent/signals';

const SUB = /^\/r\/([A-Za-z0-9_]{2,21})(?:\/|$)/;

const POST = /^\/r\/[A-Za-z0-9_]{2,21}\/comments\/([a-z0-9]{1,12})(?:\/|$)/i;

/** The post id in a thread's path, or null on any other page. */
export function postIdOf(path: string): string | null {
  return POST.exec(path)?.[1]?.toLowerCase() ?? null;
}

interface PostJson {
  created_utc?: number; num_comments?: number; score?: number; locked?: boolean; archived?: boolean; distinguished?: string | null;
}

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
  async readSignals({ url, fetch }) {
    const id = postIdOf(url.pathname);
    if (!id) return null;
    const res = await fetch(`/comments/${id}.json?limit=1&depth=1`, { credentials: 'include', headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const json = (await res.json()) as Array<{ data?: { children?: Array<{ data?: PostJson }> } }>;
    const p = json?.[0]?.data?.children?.[0]?.data;
    if (!p) return null;
    return {
      postedAt: toIso(p.created_utc ?? null),
      comments: toCount(p.num_comments),
      score: toCount(p.score),
      locked: typeof p.locked === 'boolean' ? p.locked : null,
      archived: typeof p.archived === 'boolean' ? p.archived : null,
      authorIsModerator: p.distinguished === 'moderator',
    };
  },
  readContext({ doc }) {
    const title = doc.querySelector('h1, [slot="title"]')?.textContent?.trim() ?? doc.title;
    const body = doc.querySelector('[slot="text-body"], [data-test-id="post-content"], .usertext-body, shreddit-post') ?? null;
    return { title, text: (body as HTMLElement | null)?.innerText ?? body?.textContent ?? '' };
  },
};
