/**
 * Discourse forums, on any hostname the user allowed. Detected by the generator meta tag,
 * so one adapter covers every forum running the software. A topic's signals (0.2.0) come from
 * Discourse's own JSON (`/t/<id>.json`), same origin, in the user's tab.
 */
import type { Adapter } from './types';
import { toCount, toIso } from '../agent/signals';

const TOPIC = /^\/t\/(?:[^/]+\/)?(\d{1,12})(?:\/|$)/;

interface TopicJson {
  created_at?: string; posts_count?: number; like_count?: number; closed?: boolean; archived?: boolean;
  post_stream?: { posts?: Array<{ moderator?: boolean; admin?: boolean }> };
}

export const discourse: Adapter = {
  id: 'discourse',
  version: 1,
  hosts: [],
  detect(doc) {
    return /^discourse\b/i.test(doc.querySelector('meta[name="generator"]')?.getAttribute('content') ?? '');
  },
  readMeta({ doc }) {
    const category = doc.querySelector('.category-name, .badge-category__name')?.textContent?.trim() ?? null;
    const site = doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content') ?? null;
    return { community: [site, category].filter(Boolean).join(' · ') || null };
  },
  async readRules({ url }) {
    return { text: 'This forum publishes its community guidelines here.', source: 'link', url: `https://${url.hostname}/guidelines` };
  },
  async readSignals({ url, fetch }) {
    const id = TOPIC.exec(url.pathname)?.[1];
    if (!id) return null;
    const res = await fetch(`/t/${id}.json`, { credentials: 'include', headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const t = (await res.json()) as TopicJson;
    const op = t.post_stream?.posts?.[0];
    return {
      postedAt: toIso(t.created_at ?? null),
      comments: typeof t.posts_count === 'number' ? Math.max(0, t.posts_count - 1) : null,
      score: toCount(t.like_count),
      locked: typeof t.closed === 'boolean' ? t.closed : null,
      archived: typeof t.archived === 'boolean' ? t.archived : null,
      authorIsModerator: op ? !!(op.moderator || op.admin) : null,
    };
  },
  readContext({ doc }) {
    const title = doc.querySelector('.fancy-title, #topic-title h1')?.textContent?.trim() ?? doc.title;
    const first = doc.querySelector('#post_1 .cooked, .topic-post .cooked');
    return { title, text: (first as HTMLElement | null)?.innerText ?? first?.textContent ?? '' };
  },
};
