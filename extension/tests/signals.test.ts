// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AgentSession } from '../core/agent/session';
import { genericSignals, toIso } from '../core/agent/signals';
import { postIdOf } from '../core/adapters/reddit';
import { PageSignalsSchema } from '../core/protocol';

const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');
function load(html: string) {
  document.open();
  document.write(html);
  document.close();
}
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

describe('discussion signals (0.2.0)', () => {
  it('discourse: from the topic JSON, only with context, numbers and yes/no only', async () => {
    load(fixture('discourse-topic.html'));
    const fetch = vi.fn(async (url: string) => {
      expect(url).toBe('/t/12.json');
      return json({ created_at: '2026-12-01T10:00:00.000Z', posts_count: 9, like_count: 14, closed: false, archived: false, title: 'secret words', post_stream: { posts: [{ moderator: true, cooked: '<p>text</p>' }] } });
    });
    const s = new AgentSession(document, new URL('https://forum.example.org/t/how-do-you-price/12'), fetch as never);
    expect((await s.read()).signals).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
    const r = await s.read(['context']);
    expect(r.signals).toEqual({ postedAt: '2026-12-01T10:00:00.000Z', comments: 8, score: 14, locked: false, archived: false, replyBox: true, authorIsModerator: true });
    expect(PageSignalsSchema.parse(r.signals)).toEqual(r.signals);
  });

  it('reddit: from the post JSON on a thread, nothing on other pages', async () => {
    load('<!doctype html><html><head><title>t</title></head><body><shreddit-post><h1>Which CRM?</h1></shreddit-post><textarea aria-label="Comment"></textarea></body></html>');
    const fetch = vi.fn(async (url: string) => {
      if (url.startsWith('/comments/abc123.json')) return json([{ data: { children: [{ data: { created_utc: 1765000000, num_comments: 48, score: 120, locked: true, archived: false, distinguished: null, selftext: 'not sent' } }] } }]);
      return new Response('{}', { status: 404 });
    });
    const s = new AgentSession(document, new URL('https://old.reddit.com/r/SaaS/comments/AbC123/which_crm/'), fetch as never);
    const r = await s.read(['context']);
    expect(r.signals).toEqual({ postedAt: toIso(1765000000), comments: 48, score: 120, locked: true, archived: false, replyBox: true, authorIsModerator: false });
    expect(postIdOf('/r/SaaS/submit')).toBeNull();
  });

  it('a hostile or broken answer means no signals, never a failed read', async () => {
    load(fixture('discourse-topic.html'));
    const bad = new AgentSession(document, new URL('https://forum.example.org/t/x/12'), (async () => json({ posts_count: 'lots', created_at: 'x'.repeat(5000), closed: 'yes' })) as never);
    const r = await bad.read(['context']);
    expect(r.context?.title).toBe('How do you price a SaaS?');
    // Only what passes the schema: the reply box from the page.
    expect(r.signals).toMatchObject({ postedAt: null, comments: null, locked: null, replyBox: true });
    const offline = new AgentSession(document, new URL('https://forum.example.org/t/x/12'), (async () => { throw new Error('offline'); }) as never);
    expect((await offline.read(['context'])).signals).toMatchObject({ replyBox: true, comments: null });
  });

  it('generic: the page’s own published time, else the first <time> in the content', async () => {
    load('<html><head><meta property="article:published_time" content="2026-11-30T08:00:00+01:00"></head><body><main><time datetime="2020-01-01">old</time></main></body></html>');
    const ctx = { doc: document, url: new URL('https://www.indiehackers.com/post/x'), fetch: vi.fn() as never };
    expect(await genericSignals(ctx)).toEqual({ postedAt: '2026-11-30T07:00:00.000Z' });
    load('<html><body><article><time datetime="2026-12-02T09:00:00Z">2 days</time></article></body></html>');
    expect(await genericSignals({ ...ctx, doc: document })).toEqual({ postedAt: '2026-12-02T09:00:00.000Z' });
    load('<html><body><p>nothing</p></body></html>');
    const s = new AgentSession(document, new URL('https://www.producthunt.com/p/x'), vi.fn() as never);
    expect((await s.read(['context'])).signals).toBeUndefined();
  });
});
