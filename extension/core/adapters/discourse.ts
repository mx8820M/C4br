/**
 * Discourse forums, on any hostname the user allowed. Detected by the generator meta tag,
 * so one adapter covers every forum running the software.
 */
import type { Adapter } from './types';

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
  readContext({ doc }) {
    const title = doc.querySelector('.fancy-title, #topic-title h1')?.textContent?.trim() ?? doc.title;
    const first = doc.querySelector('#post_1 .cooked, .topic-post .cooked');
    return { title, text: (first as HTMLElement | null)?.innerText ?? first?.textContent ?? '' };
  },
};
