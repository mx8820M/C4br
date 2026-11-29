/**
 * Finding the boxes a user could write in, and naming them.
 *
 * Runs inside the target page (the agent). It reads the live DOM, never the HTML source.
 * Walks open shadow roots, because some sites (newer Reddit pages) build their editors from
 * web components. Closed shadow roots are out of reach by design.
 */
import type { DetectedField } from '../protocol';

export const MAX_FIELDS = 50;
const LABEL_MAX = 200;

const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'url', 'email']);

export type FieldKind = DetectedField['kind'];

/** Every element in a root, including inside open shadow roots. */
export function* deepElements(root: Document | ShadowRoot | Element): Generator<Element> {
  const start = root instanceof Element ? [root] : Array.from(root.children);
  const stack: Element[] = [...start].reverse();
  while (stack.length) {
    const el = stack.pop()!;
    yield el;
    const kids: Element[] = [];
    if (el.shadowRoot) kids.push(...Array.from(el.shadowRoot.children));
    kids.push(...Array.from(el.children));
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]!);
  }
}

/** Query including open shadow roots. */
export function deepQueryAll(root: Document | ShadowRoot | Element, selector: string): Element[] {
  const out: Element[] = [];
  for (const el of deepElements(root)) if (el.matches(selector)) out.push(el);
  return out;
}

export function fieldKind(el: Element): FieldKind | null {
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return 'textarea';
  if (tag === 'input') {
    const type = (el.getAttribute('type') ?? '').toLowerCase();
    return TEXT_INPUT_TYPES.has(type) ? 'text' : null;
  }
  if (tag === 'select') return null; // not used for posting in R1
  const ce = (el.getAttribute('contenteditable') ?? '').toLowerCase();
  if (ce === 'true' || ce === '' && el.hasAttribute('contenteditable') || ce === 'plaintext-only') return 'contenteditable';
  if (el.getAttribute('role') === 'textbox') return 'contenteditable';
  return null;
}

/** Disabled, read-only or invisible boxes are never offered. */
export function isUsable(el: Element): boolean {
  const h = el as HTMLElement & { disabled?: boolean; readOnly?: boolean };
  if (h.disabled || h.readOnly || el.getAttribute('aria-disabled') === 'true' || el.getAttribute('aria-readonly') === 'true') return false;
  if (el.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
  const view = el.ownerDocument.defaultView;
  if (view) {
    const style = view.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  return true;
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, LABEL_MAX);

function rootOf(el: Element): Document | ShadowRoot {
  const r = el.getRootNode();
  return r instanceof ShadowRoot ? r : el.ownerDocument;
}

/** The accessible name of a box: what a screen reader would say. */
export function inferLabel(el: Element): string {
  const root = rootOf(el);
  const byIds = (ids: string) =>
    ids.split(/\s+/).map((id) => (id && 'getElementById' in root ? root.getElementById(id) : null)?.textContent ?? '').join(' ');
  const labelledby = el.getAttribute('aria-labelledby');
  if (labelledby && clean(byIds(labelledby))) return clean(byIds(labelledby));
  if (clean(el.getAttribute('aria-label'))) return clean(el.getAttribute('aria-label'));
  const id = el.getAttribute('id');
  if (id) {
    const lab = ('querySelector' in root ? root.querySelector(`label[for="${CSS.escape(id)}"]`) : null);
    if (lab && clean(lab.textContent)) return clean(lab.textContent);
  }
  const wrap = el.closest('label');
  if (wrap && clean(wrap.textContent)) return clean(wrap.textContent);
  if (clean(el.getAttribute('placeholder'))) return clean(el.getAttribute('placeholder'));
  if (clean(el.getAttribute('aria-placeholder'))) return clean(el.getAttribute('aria-placeholder'));
  if (clean(el.getAttribute('data-placeholder'))) return clean(el.getAttribute('data-placeholder'));
  if (clean(el.getAttribute('title'))) return clean(el.getAttribute('title'));
  const name = el.getAttribute('name');
  return clean(name) || '(unlabelled box)';
}

/** Candidate boxes under `root`, outermost editable only, at most MAX_FIELDS. */
export function findFields(root: Document | ShadowRoot | Element): Element[] {
  const out: Element[] = [];
  for (const el of deepElements(root)) {
    if (out.length >= MAX_FIELDS) break;
    if (!fieldKind(el) || !isUsable(el)) continue;
    // Skip editables nested inside another editable we already took.
    if (fieldKind(el) === 'contenteditable' && out.some((o) => o !== el && o.contains(el))) continue;
    out.push(el);
  }
  return out;
}

export function isRequired(el: Element): boolean {
  return (el as HTMLInputElement).required === true || el.getAttribute('aria-required') === 'true';
}
