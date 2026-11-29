// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findFields, inferLabel } from '../core/agent/fields';
import { detectLimit } from '../core/agent/limits';
import { fillField, normalize } from '../core/agent/fill';
import { editableText } from '../core/agent/limits';
import { AgentSession } from '../core/agent/session';
import { pickAdapter } from '../core/adapters/registry';
import { subredditOf } from '../core/adapters/reddit';

const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');
function load(name: string) {
  document.open();
  document.write(fixture(name));
  document.close();
}
const $ = (id: string) => document.getElementById(id)!;

describe('fields and labels (generic fixture)', () => {
  beforeEach(() => {
    load('generic.html');
    const host = $('shadow-host');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<label for="s1">Shadow box</label><textarea id="s1" maxlength="80"></textarea>';
  });
  it('finds usable boxes, inside open shadow roots too, and skips hidden, disabled and password', () => {
    const ids = findFields(document).map((e) => e.id);
    expect(ids).toEqual(['t1', 't2', 't3', 't4', 't5', 't6', 's1']);
  });
  it('names boxes the way assistive technology would', () => {
    expect(inferLabel($('t1'))).toBe('Your post');
    expect(inferLabel($('t2'))).toBe('Comment');
    expect(inferLabel($('t3'))).toBe('Headline');
    const s1 = ($('shadow-host').shadowRoot!).getElementById('s1')!;
    expect(inferLabel(s1)).toBe('Shadow box');
  });
  it('detects limits from every source, in order, and says where each came from', () => {
    expect(detectLimit($('t1'))).toEqual({ maxChars: 500, maxWords: null, maxCharsSource: 'attr' });
    expect(detectLimit($('t2'))).toEqual({ maxChars: 300, maxWords: null, maxCharsSource: 'counter' });
    expect(detectLimit($('t3'))).toEqual({ maxChars: 120, maxWords: null, maxCharsSource: 'counter' });
    expect(detectLimit($('t4'))).toEqual({ maxChars: 160, maxWords: null, maxCharsSource: 'describedby' });
    expect(detectLimit($('t5'))).toEqual({ maxChars: null, maxWords: 50, maxCharsSource: 'label' });
    expect(detectLimit($('t6'), { declared: { maxChars: 999 } })).toEqual({ maxChars: 999, maxWords: null, maxCharsSource: 'adapter' });
  });
  it('a long hostile counter text cannot slow the regexes down', () => {
    $('t2').parentElement!.querySelector('.count')!.textContent = '1'.repeat(100_000) + '/';
    const t0 = performance.now();
    detectLimit($('t2'));
    expect(performance.now() - t0).toBeLessThan(200);
  });
});

describe('fill (G1)', () => {
  beforeEach(() => load('generic.html'));
  const L = { maxChars: null, maxWords: null, maxCharsSource: null } as const;

  it('fills a textarea so frameworks notice, and reads it back exactly', async () => {
    const seen: string[] = [];
    $('t1').addEventListener('input', () => seen.push('input'));
    $('t1').addEventListener('change', () => seen.push('change'));
    const r = await fillField($('t1'), 'Hello world', L);
    expect(r).toEqual({ ok: true, chars: 11, readBack: 'exact' });
    expect(($('t1') as HTMLTextAreaElement).value).toBe('Hello world');
    expect(seen).toEqual(['input', 'change']);
  });
  it('replaces the content of a rich-text editor', async () => {
    const r = await fillField($('t6'), 'Line one\nLine two', L);
    expect(r.ok).toBe(true);
    expect(r).toMatchObject({ readBack: 'exact' });
    expect($('t6').innerHTML).toBe('Line one<br>Line two');
  });
  it('never clicks or submits anything', async () => {
    const clicks = vi.fn();
    $('submit').addEventListener('click', clicks);
    document.addEventListener('submit', clicks, true);
    await fillField($('t1'), 'x', L);
    await fillField($('t6'), 'x', L);
    expect(clicks).not.toHaveBeenCalled();
  });
  it('refuses text over the limit, disabled boxes and boxes that are gone', async () => {
    expect(await fillField($('t1'), 'x'.repeat(501), { maxChars: 500, maxWords: null, maxCharsSource: 'attr' })).toMatchObject({ ok: false, reason: 'too_long' });
    expect(await fillField($('t5'), 'a '.repeat(51), { maxChars: null, maxWords: 50, maxCharsSource: 'label' })).toMatchObject({ ok: false, reason: 'too_long' });
    expect(await fillField($('disabled'), 'x', L)).toMatchObject({ ok: false, reason: 'not_editable' });
    const gone = $('t1');
    gone.remove();
    expect(await fillField(gone, 'x', L)).toMatchObject({ ok: false, reason: 'field_gone' });
    expect(await fillField(undefined, 'x', L)).toMatchObject({ ok: false, reason: 'field_gone' });
  });
  it('reports a mismatch when the page rewrites the text', async () => {
    $('t2').addEventListener('input', (e) => { (e.target as HTMLTextAreaElement).value = 'changed by the site'; });
    expect(await fillField($('t2'), 'mine', L)).toMatchObject({ ok: false, reason: 'readback_mismatch' });
  });
});

describe('editableText', () => {
  it('keeps line breaks from <br> and paragraphs', () => {
    const d = document.createElement('div');
    d.innerHTML = '<p>one</p><p>two<br>three</p><div>four</div>';
    expect(editableText(d)).toBe('one\ntwo\nthree\nfour');
    expect(normalize('a\u00a0b \r\nc  \n\n')).toBe('a b\nc');
  });
});

describe('agent session', () => {
  beforeEach(() => load('generic.html'));
  it('hands out opaque keys, never selectors, and fills by key only', async () => {
    const s = new AgentSession(document, new URL('https://forum.example.org/t/1'), vi.fn() as never);
    const r = await s.read();
    expect(r.adapterId).toBe('generic');
    for (const f of r.fields) {
      expect(f.fieldKey).toMatch(/^fk_[0-9a-f]{24}$/);
      expect(JSON.stringify(f)).not.toMatch(/#t\d|textarea\[|getElementById/);
    }
    const first = r.fields[0]!;
    expect((await s.read()).fields[0]!.fieldKey).toBe(first.fieldKey); // stable across reads
    expect(await s.fill(first.fieldKey, 'via key')).toMatchObject({ ok: true });
    expect(($('t1') as HTMLTextAreaElement).value).toBe('via key');
    expect(await s.fill('fk_not_minted', 'x')).toMatchObject({ ok: false, reason: 'field_gone' });
  });
  it('uses the limit detected at read time when filling', async () => {
    const s = new AgentSession(document, new URL('https://forum.example.org/'), vi.fn() as never);
    const f = (await s.read()).fields.find((x) => x.label === 'Your post')!;
    expect(await s.fill(f.fieldKey, 'x'.repeat(501))).toMatchObject({ ok: false, reason: 'too_long' });
  });
});

describe('adapters', () => {
  it('reddit: subreddit from the path, rules from the JSON endpoint, declared limits', async () => {
    load('reddit-submit.html');
    expect(subredditOf('/r/SaaS/submit')).toBe('SaaS');
    expect(subredditOf('/user/x')).toBeNull();
    const fetch = vi.fn(async (url: string) => {
      expect(url).toBe('/r/SaaS/about/rules.json');
      return new Response(JSON.stringify({ rules: [{ short_name: 'No spam', description: 'Self-promotion only on Saturdays.' }] }));
    });
    const s = new AgentSession(document, new URL('https://www.reddit.com/r/SaaS/submit'), fetch as never);
    const r = await s.read();
    expect(r.adapterId).toBe('reddit');
    expect(r.meta.community).toBe('r/SaaS');
    expect(r.rules?.text).toContain('Self-promotion only on Saturdays');
    expect(r.fields.find((f) => f.label === 'Title')).toMatchObject({ maxChars: 300, maxCharsSource: 'adapter' });
    expect(r.fields.find((f) => f.label === 'Body text')).toMatchObject({ maxChars: 40_000, maxCharsSource: 'adapter' });
  });
  it('reddit: a failing rules request does not break the read', async () => {
    load('reddit-submit.html');
    const s = new AgentSession(document, new URL('https://www.reddit.com/r/SaaS/submit'), (async () => { throw new Error('offline'); }) as never);
    const r = await s.read();
    expect(r.rules).toBeNull();
    expect(r.fields.length).toBe(2);
  });
  it('discourse: detected on any hostname, with context only when asked', async () => {
    load('discourse-topic.html');
    expect(pickAdapter('forum.example.org', document).id).toBe('discourse');
    const s = new AgentSession(document, new URL('https://forum.example.org/t/how-do-you-price/12'), vi.fn() as never);
    const plain = await s.read();
    expect(plain.context).toBeUndefined();
    expect(plain.meta.community).toBe('Example Forum · Pricing');
    expect(plain.rules?.url).toBe('https://forum.example.org/guidelines');
    const withCtx = await s.read(['context']);
    expect(withCtx.context?.title).toBe('How do you price a SaaS?');
    expect(withCtx.context?.text).toContain('price per seat');
  });
  it('host adapters win over detectors; unknown pages fall back to generic', () => {
    load('discourse-topic.html');
    expect(pickAdapter('www.producthunt.com', document).id).toBe('producthunt');
    load('generic.html');
    expect(pickAdapter('forum.example.org', document).id).toBe('generic');
    expect(pickAdapter('www.reddit.com.evil.com', document).id).toBe('generic');
  });
});
