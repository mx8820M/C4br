/**
 * Character and word limits of a box (docs/PLAN.md, Character-limit detection).
 *
 * First reliable hit wins:
 *   1. maxlength            authoritative
 *   2. aria-describedby     "Maximum 300 characters"
 *   3. a counter nearby     "0/300", "250 characters left": reflects the user's real limit
 *   4. label/placeholder    prose
 *   5. adapter declaration  last resort
 * Every regex input is capped (ReDoS guard). The source is always reported.
 */
import type { DetectedField } from '../protocol';

const CAP = 500;
const cap = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, CAP);

const PROSE = /\b(?:max(?:imum)?|up to|limit(?:ed)? to|no more than)\s*:?\s*(\d{1,6})\s*(characters?|chars?|words?)\b/i;
const SLASH = /^\s*(\d{1,6})\s*\/\s*(\d{1,6})\s*$/;
const REMAINING = /^\s*(-?\d{1,6})\s*(characters?|chars?|words?)?\s*(?:remaining|left)\b/i;

export interface Limit {
  maxChars: number | null;
  maxWords: number | null;
  maxCharsSource: DetectedField['maxCharsSource'];
}

const NONE: Limit = { maxChars: null, maxWords: null, maxCharsSource: null };

function fromProse(text: string, source: NonNullable<Limit['maxCharsSource']>): Limit | null {
  const m = PROSE.exec(cap(text));
  if (!m) return null;
  const n = Number(m[1]);
  if (!(n > 0)) return null;
  return /word/i.test(m[2]!) ? { maxChars: null, maxWords: n, maxCharsSource: source } : { maxChars: n, maxWords: null, maxCharsSource: source };
}

const BLOCK = new Set(['P', 'DIV', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE']);

/**
 * The text a rich-text editor holds, with its line breaks: text nodes as they are, `<br>` as a
 * newline, and a newline between block elements. (innerText depends on CSS and differs between
 * browsers, so it isn't used for the read-back.)
 */
export function editableText(el: Element): string {
  let out = '';
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) out += (child as Text).data;
      else if (child.nodeType === 1) {
        const tag = (child as Element).tagName;
        if (tag === 'BR') out += '\n';
        else {
          const block = BLOCK.has(tag);
          if (block && out && !out.endsWith('\n')) out += '\n';
          walk(child);
          if (block && !out.endsWith('\n')) out += '\n';
        }
      }
    }
  };
  walk(el);
  return out.replace(/\n$/, '');
}

export function currentText(el: Element): string {
  if ('value' in el && typeof (el as HTMLInputElement).value === 'string') return (el as HTMLInputElement).value;
  return editableText(el);
}

const isTextBox = (e: Element) => e.matches('textarea, input, [contenteditable], [role="textbox"]');

/**
 * A counter element near the box: the box's container and up to 3 ancestors, but never an
 * ancestor that also holds ANOTHER box (its counter could belong to that one).
 */
function fromCounter(el: Element, container: Element | null): Limit | null {
  const scopes: Element[] = [];
  let p: Element | null = container ?? el.parentElement;
  for (let i = 0; p && i < 4; i++, p = p.parentElement) {
    const others = Array.from(p.querySelectorAll('*')).some((x) => x !== el && !x.contains(el) && !el.contains(x) && isTextBox(x));
    if (others) break;
    scopes.push(p);
  }
  const used = currentText(el).length;
  for (const scope of scopes) {
    for (const c of Array.from(scope.querySelectorAll('*')).slice(0, 400)) {
      if (c === el || c.contains(el) || c.children.length > 0) continue;
      const t = cap(c.textContent);
      if (!t || t.length > 40) continue;
      const s = SLASH.exec(t);
      if (s) {
        const max = Number(s[2]);
        if (max > 0 && Number(s[1]) <= max) return { maxChars: max, maxWords: null, maxCharsSource: 'counter' };
      }
      const r = REMAINING.exec(t);
      if (r) {
        const remaining = Number(r[1]);
        if (/word/i.test(r[2] ?? '')) continue;
        if (remaining + used > 0) return { maxChars: remaining + used, maxWords: null, maxCharsSource: 'counter' };
      }
    }
  }
  return null;
}

export function detectLimit(el: Element, opts: { container?: Element | null; declared?: Partial<Limit> | null } = {}): Limit {
  const ml = Number(el.getAttribute('maxlength'));
  if (Number.isInteger(ml) && ml > 0) return { maxChars: ml, maxWords: null, maxCharsSource: 'attr' };

  const describedby = el.getAttribute('aria-describedby');
  if (describedby) {
    const root = el.getRootNode() as Document | ShadowRoot;
    const text = describedby.split(/\s+/).map((id) => ('getElementById' in root ? root.getElementById(id) : null)?.textContent ?? '').join(' ');
    const hit = fromProse(text, 'describedby');
    if (hit) return hit;
  }

  const counter = fromCounter(el, opts.container ?? null);
  if (counter) return counter;

  for (const attr of ['aria-label', 'placeholder', 'aria-placeholder', 'title']) {
    const hit = fromProse(el.getAttribute(attr) ?? '', 'label');
    if (hit) return hit;
  }
  const id = el.getAttribute('id');
  if (id) {
    const lab = el.ownerDocument.querySelector(`label[for="${CSS.escape(id)}"]`);
    const hit = lab ? fromProse(lab.textContent ?? '', 'label') : null;
    if (hit) return hit;
  }

  if (opts.declared && (opts.declared.maxChars || opts.declared.maxWords)) {
    return { maxChars: opts.declared.maxChars ?? null, maxWords: opts.declared.maxWords ?? null, maxCharsSource: 'adapter' };
  }
  return NONE;
}

export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
