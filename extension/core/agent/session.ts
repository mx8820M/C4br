/**
 * The agent's per-page state and its two operations, read and fill.
 *
 * fieldKeys are opaque random handles; the element map stays inside the page's isolated
 * world. Nothing that could address an element (a selector, an XPath) ever leaves.
 */
import type { DetectedField, PageSignals } from '../protocol';
import { pickAdapter } from '../adapters/registry';
import type { Adapter, AdapterContext, PageMeta, Rules } from '../adapters/types';
import { findFields, fieldKind, inferLabel, isRequired } from './fields';
import { detectLimit, type Limit } from './limits';
import { fillField, type FillResult } from './fill';
import { readSignals } from './signals';

export const RULES_MAX = 4_000;
export const CONTEXT_MAX = 8_000;

export interface ReadResult {
  adapterId: string;
  meta: PageMeta;
  rules: Rules | null;
  fields: DetectedField[];
  context?: { title: string; text: string };
  /** 0.2.0: numbers and yes/no about the discussion, read with `context` (core/agent/signals.ts). */
  signals?: PageSignals;
}

interface Entry { ref: WeakRef<Element>; limit: Limit }

function randomKey(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return 'fk_' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export class AgentSession {
  private keys = new Map<string, Entry>();
  private byElement = new WeakMap<Element, string>();

  constructor(private doc: Document, private url: URL, private fetcher: typeof fetch) {}

  private ctx(): AdapterContext {
    return { doc: this.doc, url: this.url, fetch: this.fetcher };
  }

  adapter(): Adapter {
    return pickAdapter(this.url.hostname, this.doc);
  }

  async read(include: readonly string[] = []): Promise<ReadResult> {
    const adapter = this.adapter();
    const ctx = this.ctx();
    const root = adapter.fieldRoot?.(ctx) ?? this.doc;
    const fields: DetectedField[] = [];
    for (const el of findFields(root)) {
      const limit = detectLimit(el, { declared: adapter.declaredLimit?.(el, ctx) ?? null });
      let key = this.byElement.get(el);
      if (!key) {
        key = randomKey();
        this.byElement.set(el, key);
      }
      this.keys.set(key, { ref: new WeakRef(el), limit });
      fields.push({ fieldKey: key, label: inferLabel(el), kind: fieldKind(el)!, required: isRequired(el), ...limit });
    }
    let rules: Rules | null = null;
    try {
      rules = (await adapter.readRules?.(ctx)) ?? null;
    } catch {
      rules = null;
    }
    if (rules) rules = { ...rules, text: rules.text.slice(0, RULES_MAX) };
    const meta: PageMeta = { title: (this.doc.title ?? '').slice(0, 300), community: null, path: this.url.pathname, ...adapter.readMeta?.(ctx) };
    const out: ReadResult = { adapterId: adapter.id, meta, rules, fields };
    if (include.includes('context')) {
      const c = adapter.readContext?.(ctx);
      if (c) out.context = { title: c.title.slice(0, 300), text: c.text.replace(/\s+\n/g, '\n').trim().slice(0, CONTEXT_MAX) };
      const signals = await readSignals(adapter, ctx, fields);
      if (signals) out.signals = signals;
    }
    return out;
  }

  async fill(fieldKey: string, text: string): Promise<FillResult> {
    const entry = this.keys.get(fieldKey);
    return fillField(entry?.ref.deref(), text, entry?.limit ?? { maxChars: null, maxWords: null, maxCharsSource: null });
  }
}
